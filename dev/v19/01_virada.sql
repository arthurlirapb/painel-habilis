-- v19 (23/12/2026): troca de ano letivo. O ano corrente vem de habilis_painel_dados config/ano; anos fechados ficam no schema ano_<ano>.
create or replace function public.painel_ano() returns int language sql stable security definer set search_path to 'public' as $$
  select coalesce((select (payload->>'ano')::int from habilis_painel_dados where source='config' and chunk_key='ano'), 2026) $$;
create or replace function public.rt_titulo(t text) returns text language sql immutable set search_path to 'public' as $$
  select nullif(string_agg(case when o>1 and lower(x) in ('de','da','do','das','dos','e') then lower(x) else initcap(lower(x)) end, ' ' order by o),'') from regexp_split_to_table(trim(regexp_replace(coalesce(t,''),'\s+',' ','g')),' ') with ordinality q(x,o) $$;

create or replace function public.rt_atualizar() returns boolean language plpgsql security definer set search_path to 'public' as $$
declare v_ts timestamptz; v_hoje date; v_ex_a jsonb; v_ex_g jsonb; v_ck text;
begin
  select max(updated_at) into v_ts from habilis_painel_dados where source in ('activesoft_all','geekieone_all') or (source='config' and chunk_key='inativos');
  if v_ts is null or v_ts is not distinct from (select ts from rt_base where k='base') then return false; end if;
  perform pg_advisory_xact_lock(202712);
  if v_ts is not distinct from (select ts from rt_base where k='base') then return false; end if;
  select coalesce((payload->>'extraido_em')::date, current_date) into v_hoje from habilis_painel_dados where source='config' and chunk_key='info';
  select coalesce(payload->'asf','[]'), coalesce(payload->'gk','[]') into v_ex_a, v_ex_g from habilis_painel_dados where source='config' and chunk_key='inativos';
  v_ex_a := coalesce(v_ex_a,'[]'); v_ex_g := coalesce(v_ex_g,'[]');
  -- notas
  create temp table if not exists _n(aid int, ano int, unidade text, serie text, did int, disc text, tri int, ae1 numeric, ae2 numeric, aq numeric, media numeric, rec numeric) on commit drop;
  delete from _n where true;
  insert into _n
    with dn as (select t.key t, (d->>'id')::int id, trim(d->>'label') label from habilis_painel_dados h, jsonb_each(h.payload->'discs') t, jsonb_array_elements(t.value) d where h.source='activesoft_all' and h.chunk_key='meta_v2'),
    r as (select (x->>'a')::int a, x->>'t' t, (x->>'d')::int d, (x->>'tri')::int tri, (x->>'n')::numeric n from habilis_painel_dados h, jsonb_array_elements(h.payload->'rec') x where h.source='activesoft_all' and h.chunk_key like 'rec_v1%')
    select distinct on (1,2,3,4,5,7) (k.v->>'a')::int, t.ano, t.unidade, t.serie, (k.v->>'d')::int, coalesce(dn.label,'Disciplina '||(k.v->>'d')), substr(k.v->>'fl',1,1)::int,
      case when (k.v->>'n1')::numeric>=0 then (k.v->>'n1')::numeric end, case when (k.v->>'n2')::numeric>=0 then (k.v->>'n2')::numeric end, case when (k.v->>'n3')::numeric>=0 then (k.v->>'n3')::numeric end,
      case when (k.v->>'nf')::numeric>=0 then (k.v->>'nf')::numeric end, r.n
    from habilis_painel_dados h, jsonb_array_elements(h.payload->'notas') k(v)
      join rt_turmas t on t.fonte='asf' and t.tid = (k.v->>'t')
      left join dn on dn.t = (k.v->>'t') and dn.id = (k.v->>'d')::int
      left join r on r.a=(k.v->>'a')::int and r.t=(k.v->>'t') and r.d=(k.v->>'d')::int and r.tri=substr(k.v->>'fl',1,1)::int
    where h.source='activesoft_all' and h.chunk_key like 'notas_v2%' and k.v->>'fl' ~ '^[123]' and k.v->>'a' is not null
      and greatest((k.v->>'n1')::numeric,(k.v->>'n2')::numeric,(k.v->>'n3')::numeric,(k.v->>'nf')::numeric) >= 0 /* pauta ainda sem nota não entra: esconderia o histórico do ano anterior */ and not v_ex_a @> to_jsonb((k.v->>'a')::int);
  delete from rt_notas where ano in (select distinct ano from _n);
  insert into rt_notas select * from _n;
  -- presença
  delete from rt_freq where ano in (select distinct t.ano from habilis_painel_dados h, jsonb_array_elements(h.payload->'diarios') d join rt_turmas t on t.fonte='asf' and t.tid=(d->>'t') where h.source='activesoft_all' and h.chunk_key like 'freq_v1%');
  insert into rt_freq
    select a.key::int, t.ano, t.unidade, t.serie, trim(coalesce(d->>'dn','')), substr(d->>'fl',1,1)::int, sum(regexp_count(a.value,'P')), sum(regexp_count(a.value,'F')), sum(regexp_count(a.value,'J'))
    from habilis_painel_dados h, jsonb_array_elements(h.payload->'diarios') d join rt_turmas t on t.fonte='asf' and t.tid=(d->>'t'), jsonb_each_text(d->'al') a
    where h.source='activesoft_all' and h.chunk_key like 'freq_v1%' and d->>'fl' ~ '^[123]' and not v_ex_a @> to_jsonb(a.key::int) group by 1,2,3,4,5,6;
  -- Geekie: por aluno, semana (segunda do prazo) e disciplina; só atividades com prazo encerrado contam no engajamento
  delete from rt_geekie where ano in (select ano from rt_turmas where fonte='gk' and tid in (select g->>'id' from habilis_painel_dados h, jsonb_array_elements(h.payload->'groups') g where h.source='geekieone_all' and h.chunk_key='meta_v2'));
  -- um bloco por vez, já só com os campos usados: agrupar tudo de uma vez derrubou o banco em 23/12
  for v_ck in select chunk_key from habilis_painel_dados where source='geekieone_all' and chunk_key like 'acts_v2%' order by 1 loop
    insert into rt_geekie
      select z.m, z.ano, z.unidade, z.serie, z.sem, z.disc, count(*) filter (where z.fim<=v_hoje), count(*) filter (where z.fim<=v_hoje and z.d='1'), sum(z.a), sum(z.k)
      from (select s->>'m' m, q.ano, q.unidade, q.serie, date_trunc('week', q.fim)::date sem, q.disc, q.fim, s->>'d' d, coalesce((s->>'a')::int,0) a, coalesce((s->>'k')::numeric,0) k
            from (select t.ano, t.unidade, t.serie, trim(a->>'disc') disc, substr(coalesce(a->>'end',a->>'start',a->>'created'),1,10)::date fim, a->'students' st
                  from habilis_painel_dados h, jsonb_array_elements(h.payload->'acts') a join rt_turmas t on t.fonte='gk' and t.tid=(a->>'grp')
                  where h.source='geekieone_all' and h.chunk_key=v_ck offset 0) q, jsonb_array_elements(q.st) s offset 0) z
      where not v_ex_g @> to_jsonb(z.m) group by 1,2,3,4,5,6
    on conflict (gid,ano,unidade,serie,semana,disc) do update set atrib=rt_geekie.atrib+excluded.atrib, fez=rt_geekie.fez+excluded.fez, resp=rt_geekie.resp+excluded.resp, acertos=rt_geekie.acertos+excluded.acertos;
  end loop;
  insert into rt_gk_nomes select s.key, s.value#>>'{}' from habilis_painel_dados h, jsonb_each(h.payload->'students') s where h.source='geekieone_all' and h.chunk_key='meta_v2'
    on conflict (gid) do update set nome=excluded.nome;
  insert into rt_base values('base', v_ts, jsonb_build_object('extraido_em', v_hoje)) on conflict (k) do update set ts=excluded.ts, info=excluded.info;
  return true;
end $$;

create or replace function public.esc_sync() returns void language plpgsql security definer set search_path to 'public' as $$
declare v_sig text; v_n int;
begin
  -- nome: o do ActiveSoft quando o aluno já está ligado (aid); senão o do CRM
  insert into esc_alunos(id,unidade,serie,nome,matricula)
    select c.id, c.unidade, c.serie, coalesce(rt_titulo(m.v->>'n'), c.nome), c.matricula from (
      select 'B'||id id,'Bessa' unidade,serie,trim(regexp_replace(nome,'\s+',' ','g')) nome,nullif(trim(matricula),'') matricula from crm_bessa_turmas_2027 where coalesce(trim(nome),'')<>'' and serie is not null
      union all select 'S'||id,'Sul',serie,trim(regexp_replace(nome,'\s+',' ','g')),nullif(trim(matricula),'') from crm_turmas_2027 where coalesce(trim(nome),'')<>'' and serie is not null) c
    left join esc_alunos o on o.id=c.id
    left join (select key k, value v from habilis_painel_dados, jsonb_each(payload->'alunos') where source='activesoft_all' and chunk_key='meta_v2') m on m.k=o.aid::text
  on conflict (id) do update set serie=excluded.serie, nome=excluded.nome, matricula=excluded.matricula, ativo=true, atualizado_em=now()
    where (esc_alunos.serie,esc_alunos.nome,esc_alunos.matricula,esc_alunos.ativo) is distinct from (excluded.serie,excluded.nome,excluded.matricula,true);
  update esc_alunos e set ativo=false, atualizado_em=now() where e.ativo and not exists (select 1 from crm_bessa_turmas_2027 c where 'B'||c.id=e.id) and not exists (select 1 from crm_turmas_2027 c where 'S'||c.id=e.id);
  -- o cruzamento com ActiveSoft e Geekie só roda quando o retrato ou a lista de alunos muda
  select coalesce((select ts::text from rt_base where k='base'),'')||'|'||count(*)||'|'||coalesce(max(atualizado_em)::text,'') into v_sig from esc_alunos;
  if v_sig = (select info->>'sig' from rt_base where k='liga') then return; end if;
  update esc_alunos e set aid=m.aid from (select key::int aid, value->>'m' mat from habilis_painel_dados, jsonb_each(payload->'alunos') where source='activesoft_all' and chunk_key='meta_v2') m
    where e.matricula=m.mat and e.aid is distinct from m.aid;
  -- novatos já lançados no ActiveSoft sem matrícula no CRM: nome idêntico e único
  update esc_alunos e set aid=m.aid from (select min(key::int) aid, rt_norm(value->>'n') n from habilis_painel_dados, jsonb_each(payload->'alunos') where source='activesoft_all' and chunk_key='meta_v2' group by 2 having count(*)=1) m
    where e.aid is null and e.ativo and rt_norm(e.nome)=m.n and not exists (select 1 from esc_alunos o where o.aid=m.aid);
  -- novatos com nome incompleto no CRM: mesmo primeiro nome e demais nomes contidos no do ActiveSoft, na mesma turma, um para um (repete enquanto achar)
  loop
    with a as (select key::int aid, t.serie, t.unidade, rt_tokens(value->>'n') k from habilis_painel_dados, jsonb_each(payload->'alunos') join rt_turmas t on t.fonte='asf' and t.tid=(value->>'t') where source='activesoft_all' and chunk_key='meta_v2' and not exists (select 1 from esc_alunos o where o.aid=key::int)),
    c as (select e.id, a.aid from esc_alunos e join a on a.serie=e.serie and a.unidade=e.unidade and a.k[1]=(rt_tokens(e.nome))[1] and rt_tokens(e.nome)<@a.k where e.ativo and e.aid is null)
    update esc_alunos e set aid=c.aid from c where e.id=c.id and (select count(*) from c x where x.id=c.id)=1 and (select count(*) from c x where x.aid=c.aid)=1;
    get diagnostics v_n = row_count; exit when v_n=0;
  end loop;
  if exists (select 1 from esc_alunos where ativo and gid is null and not gid_manual) then
    with t as (select distinct on (aid) aid, ano, unidade, serie from rt_notas order by aid, ano desc),
    e as (select e.id, t.ano, t.unidade, t.serie, rt_norm(e.nome) n, rt_tokens(e.nome) k from esc_alunos e join t on t.aid=e.aid where e.ativo and e.gid is null and not e.gid_manual
      union select e.id, painel_ano(), e.unidade, e.serie, rt_norm(e.nome), rt_tokens(e.nome) from esc_alunos e where e.ativo and e.gid is null and not e.gid_manual),
    g as (select r.gid, r.ano, r.unidade, r.serie, rt_norm(n.nome) n, rt_tokens(n.nome) k from (select distinct gid, ano, unidade, serie from rt_geekie offset 0) r join rt_gk_nomes n using(gid) where not exists (select 1 from esc_alunos o where o.gid=r.gid)),
    c as (select e.id, g.gid, (e.n=g.n) exato from e join g on (g.ano,g.unidade,g.serie)=(e.ano,e.unidade,e.serie) and e.k[1]=g.k[1] and (e.n=g.n or e.k<@g.k or g.k<@e.k)),
    u as (select id, gid from c where exato union select c.id, c.gid from c where not exato and not exists (select 1 from c x where x.id=c.id and x.gid<>c.gid) and not exists (select 1 from c x where x.gid=c.gid and x.id<>c.id))
    update esc_alunos e set gid=u.gid from u where e.id=u.id and (select count(*) from u z where z.gid=u.gid)=1 and (select count(*) from u z where z.id=u.id)=1;
  end if;
  insert into rt_base values('liga', now(), jsonb_build_object('sig',v_sig)) on conflict (k) do update set ts=excluded.ts, info=excluded.info;
end $$;

create or replace function public.habilis_promover_retrato(p_source text, p_data date, p_token text) returns jsonb language plpgsql security definer set search_path to 'public','extensions' as $$
declare v_pw text; v_staging int; v_chunks int; v_info jsonb; v_req text; v_ano jsonb; v_atual int := painel_ano(); v_novo int; v_cfg jsonb;
begin
  if not exists (select 1 from habilis_segredos where k='promo_token' and v=p_token) then raise exception 'token invalido'; end if;
  if p_source not in ('geekieone_all','activesoft_all','medalhei','lize') then raise exception 'source invalida'; end if;
  select count(*) into v_staging from habilis_staging where source = p_source;
  if v_staging = 0 then raise exception 'staging vazio para %', p_source; end if;
  select v into v_pw from habilis_segredos where k='painel_pw';

  if p_source in ('medalhei','lize') then
    v_req := case p_source when 'medalhei' then 'm_v1' else 'lz_v1' end;
    if not exists (select 1 from habilis_staging where source=p_source and chunk_key=v_req) then raise exception 'retrato incompleto: falta %', v_req; end if;
    delete from habilis_painel_dados where source=p_source;
    insert into habilis_painel_dados (source, chunk_key, payload, updated_at) select source, chunk_key, payload, now() from habilis_staging where source=p_source;
  else
    -- o retrato diz de que ano é; favorito antigo não diz e não pode regravar o ano que já fechou
    select payload into v_ano from habilis_staging where source=p_source and chunk_key='ano_v1' order by id desc limit 1;
    v_novo := coalesce((v_ano->>'ano')::int, 2026);
    if v_novo < v_atual then raise exception 'Este favorito é do ano letivo de %. Pegue o novo no Painel, no botão Atualizar. Nada foi gravado.', v_novo; end if;
    if v_novo > v_atual and v_novo > habilis_ano_liberado() then raise exception 'A troca do Painel para % ainda não foi liberada. Nada foi gravado.', v_novo; end if;
    if p_source = 'geekieone_all' then
      if v_novo > v_atual then raise exception 'Atualize primeiro o ActiveSoft de %. Nada foi gravado.', v_novo; end if;
      if not exists (select 1 from habilis_staging where source=p_source and chunk_key='meta_v2') then raise exception 'retrato incompleto: falta meta_v2'; end if;
      delete from habilis_painel_dados where source='geekieone_all';
      insert into habilis_painel_dados (source, chunk_key, payload, updated_at) select source, chunk_key, payload, now() from habilis_staging where source='geekieone_all' and chunk_key<>'ano_v1';
      insert into rt_turmas(fonte,tid,ano,serie,unidade)
        select 'gk', g->>'id', v_novo, m[1]||case when m[1]::int<=3 then 'ª série' else 'º ano' end, case when g->>'u' ~* 'bessa' then 'Bessa' else 'Sul' end
        from habilis_staging s, jsonb_array_elements(s.payload->'groups') g, regexp_match(g->>'n','^\s*(\d)\s*[ºª°]') m where s.source='geekieone_all' and s.chunk_key='meta_v2' and m is not null and g->>'u' ~* 'bessa|banc[aá]rios|sul'
        on conflict (fonte,tid) do nothing;
    else
      if v_ano is null or (select count(*) from jsonb_object_keys(v_ano->'alunos')) < 50 then raise exception 'retrato incompleto: faltam as turmas. Nada foi gravado.'; end if;
      if v_novo > v_atual then
        if to_regnamespace('ano_'||v_atual) is null then raise exception 'O ano de % ainda não foi arquivado. Nada foi gravado.', v_atual; end if;
        -- vira o ano: Geekie, inativos e agendamentos da Busca Ativa recomeçam vazios
        delete from habilis_painel_dados where source='geekieone_all' or (source='config' and chunk_key in ('inativos','ano'));
        insert into habilis_painel_dados(source,chunk_key,payload) values ('geekieone_all','meta_v2','{"groups":[],"students":{}}'), ('config','inativos',jsonb_build_object('atualizado_em',p_data,'criterio','Os alunos vêm das turmas do ActiveSoft; quem sai da escola deixa de aparecer sozinho.','asf','[]'::jsonb,'gk','[]'::jsonb,'manuais','[]'::jsonb,'detalhe','{}'::jsonb));
        delete from habilis_painel_cripto where source='geekieone_all';
        delete from habilis_busca_ativa where agendado_em < now();
      end if;
      delete from habilis_painel_dados where source='activesoft_all';
      insert into habilis_painel_dados (source, chunk_key, payload, updated_at) select source, chunk_key, payload, now() from habilis_staging where source='activesoft_all' and chunk_key<>'ano_v1';
      insert into habilis_painel_dados (source, chunk_key, payload, updated_at) values ('activesoft_all','meta_v2',jsonb_build_object('alunos',v_ano->'alunos','catalog',v_ano->'catalog','discs',v_ano->'discs','fases',v_ano->'fases'),now());
      select payload into v_cfg from habilis_painel_dados where source='config' and chunk_key='ano';
      v_cfg := coalesce(v_cfg,'{"gk":{}}') || jsonb_build_object('ano',v_novo,'asf',v_ano->'asf') || case when v_ano ? 'tri' then jsonb_build_object('tri',v_ano->'tri','inicio',v_ano->'inicio') else '{}' end;
      insert into habilis_painel_dados(source,chunk_key,payload,updated_at) values ('config','ano',v_cfg,now()) on conflict (source,chunk_key) do update set payload=excluded.payload, updated_at=now();
      insert into rt_turmas(fonte,tid,ano,serie,unidade) select 'asf', key, v_novo, value->>0, value->>2 from jsonb_each(v_ano->'asf') on conflict (fonte,tid) do update set ano=excluded.ano, serie=excluded.serie, unidade=excluded.unidade;
      insert into app_turmas(turma_id,serie,turma,unidade) select key::int, value->>0, value->>1, value->>2 from jsonb_each(v_ano->'asf') on conflict (turma_id) do update set serie=excluded.serie, turma=excluded.turma, unidade=excluded.unidade;
    end if;
    v_info := jsonb_build_object('extraido_em', to_char(p_data, 'YYYY-MM-DD'));
    insert into habilis_painel_dados(source,chunk_key,payload,updated_at) values ('config','info',v_info,now()) on conflict (source,chunk_key) do update set payload=excluded.payload, updated_at=now();
  end if;

  delete from habilis_painel_cripto where source = p_source;
  insert into habilis_painel_cripto (source, chunk_key, enc)
    select source, chunk_key, encode(extensions.pgp_sym_encrypt(payload::text, v_pw, 'compress-algo=1, cipher-algo=aes256'), 'base64')
    from habilis_painel_dados where source = p_source or (p_source in ('geekieone_all','activesoft_all') and source='config') or (v_novo > v_atual and source='geekieone_all')
    on conflict (source, chunk_key) do update set enc = excluded.enc, updated_at = now();
  select count(*) into v_chunks from habilis_painel_cripto where source=p_source;
  delete from habilis_staging where source = p_source;
  return jsonb_build_object('ok', true, 'source', p_source, 'chunks', v_chunks, 'extraido_em', to_char(p_data, 'YYYY-MM-DD'), 'ano', v_novo);
end $$;

do $$ declare d text; begin  -- Assessoria: a "última semana da Geekie" é só do ano corrente
  select pg_get_functiondef('public.as_dados()'::regprocedure) into d;
  if d not like '%ano=painel_ano()%' then execute replace(d, 'from rt_geekie where atrib>0 and semana <=', 'from rt_geekie where ano=painel_ano() and atrib>0 and semana <='); end if;
end $$;
revoke all on function public.painel_ano(), public.rt_titulo(text), public.rt_atualizar(), public.esc_sync() from public, anon, authenticated;

-- lista de alunos do app de comunicação: usa a turma do cadastro (vale mesmo antes de existir pauta de notas)
create or replace function public.app_lista_alunos() returns table(matricula text, nome text, serie text, turma text, unidade text) language sql stable security definer set search_path to 'public' as $$
  with al as (
    select k as id, v->>'m' as matricula, initcap(lower(v->>'n')) as nome, (v->>'t')::int as t
    from public.habilis_painel_dados, jsonb_each(payload->'alunos') e(k,v)
    where source = 'activesoft_all' and chunk_key = 'meta_v2'
  ), tu as (
    select id::int as id, t as turma_id from al where t is not null
    union
    select distinct n.a, n.t from public.habilis_painel_dados d, jsonb_to_recordset(d.payload->'notas') as n(a int, t int)
    where d.source = 'activesoft_all' and d.chunk_key like 'notas_v2%'
  )
  select al.matricula, al.nome, t.serie, t.turma || ' ' || t.unidade as turma, t.unidade
  from al join tu on tu.id = al.id::int join public.app_turmas t on t.turma_id = tu.turma_id
  where public.app_eh_atendente(null)
  order by t.unidade, t.serie, al.nome;
$$;
