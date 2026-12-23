create or replace function public.pn_user() returns public.painel_usuarios language sql stable security definer set search_path to 'public' as $$
  select u.* from public.painel_usuarios u where auth.uid() is not null and u.ativo
   and (u.auth_uid = auth.uid() or (u.email_google is not null and lower(u.email_google) = lower(coalesce(auth.jwt()->>'email','')))) limit 1 $$;

create or replace function public.rt_norm(t text) returns text language sql immutable set search_path to 'public' as $$
  select trim(regexp_replace(translate(lower(coalesce(t,'')),'áàâãäéêëèíïìóôõöòúüùçñ','aaaaaeeeeiiiooooouuucn'),'[^a-z0-9]+',' ','g')) $$;
create or replace function public.rt_tokens(t text) returns text[] language sql immutable set search_path to 'public' as $$
  select coalesce(array_agg(case x when 'bia' then 'beatriz' when 'bea' then 'beatriz' else x end order by o),'{}') from unnest(string_to_array(public.rt_norm(t),' ')) with ordinality q(x,o) where x not in ('de','da','do','das','dos','e','d','') $$;

-- lê o retrato (ActiveSoft + Geekie) e guarda em tabelas prontas para consulta por aluno; só refaz quando o retrato muda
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
    where h.source='activesoft_all' and h.chunk_key like 'notas_v2%' and k.v->>'fl' ~ '^[123]' and k.v->>'a' is not null and not v_ex_a @> to_jsonb((k.v->>'a')::int);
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

-- alunos de 2027 = turmas do CRM; liga cada um ao ActiveSoft (matrícula) e à Geekie (nome, na mesma turma)
create or replace function public.esc_sync() returns void language plpgsql security definer set search_path to 'public' as $$
declare v_sig text;
begin
  insert into esc_alunos(id,unidade,serie,nome,matricula)
    select 'B'||id,'Bessa',serie,trim(regexp_replace(nome,'\s+',' ','g')),nullif(trim(matricula),'') from crm_bessa_turmas_2027 where coalesce(trim(nome),'')<>'' and serie is not null
    union all select 'S'||id,'Sul',serie,trim(regexp_replace(nome,'\s+',' ','g')),nullif(trim(matricula),'') from crm_turmas_2027 where coalesce(trim(nome),'')<>'' and serie is not null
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
  if exists (select 1 from esc_alunos where ativo and gid is null and not gid_manual) then
    with t as (select distinct on (aid) aid, ano, unidade, serie from rt_notas order by aid, ano desc),
    e as (select e.id, t.ano, t.unidade, t.serie, rt_norm(e.nome) n, rt_tokens(e.nome) k from esc_alunos e join t on t.aid=e.aid where e.ativo and e.gid is null and not e.gid_manual),
    g as (select r.gid, r.ano, r.unidade, r.serie, rt_norm(n.nome) n, rt_tokens(n.nome) k from (select distinct gid, ano, unidade, serie from rt_geekie offset 0) r join rt_gk_nomes n using(gid) where not exists (select 1 from esc_alunos o where o.gid=r.gid)),
    c as (select e.id, g.gid, (e.n=g.n) exato from e join g on (g.ano,g.unidade,g.serie)=(e.ano,e.unidade,e.serie) and e.k[1]=g.k[1] and (e.n=g.n or e.k<@g.k or g.k<@e.k)),
    u as (select id, gid from c where exato union select c.id, c.gid from c where not exato and not exists (select 1 from c x where x.id=c.id and x.gid<>c.gid) and not exists (select 1 from c x where x.gid=c.gid and x.id<>c.id))
    update esc_alunos e set gid=u.gid from u where e.id=u.id and (select count(*) from u z where z.gid=u.gid)=1 and (select count(*) from u z where z.id=u.id)=1;
  end if;
  insert into rt_base values('liga', now(), jsonb_build_object('sig',v_sig)) on conflict (k) do update set ts=excluded.ts, info=excluded.info;
end $$;

-- assessor nunca recebe a chave que abre os dados de todos
create or replace function public.painel_chave() returns text language plpgsql security definer set search_path to 'public' as $$
declare v text; me jsonb := public.painel_me();
begin
  if me is null then raise exception 'acesso negado'; end if;
  if me->>'papel' in ('assessor','tesouraria') then raise exception 'perfil sem acesso aos dados gerais'; end if;
  select s.v into v from public.habilis_segredos s where s.k = 'painel_pw';
  return v;
end $$;
create or replace function public.pn_acesso(p_login text, p_nome text, p_cargo text, p_papel text, p_unidade text, p_apps text[], p_ativo boolean) returns jsonb language plpgsql security definer set search_path to 'public','extensions','auth' as $$
declare v_login text := lower(trim(p_login)); v_uid uuid; v_senha text; v_email text; ex boolean;
begin
  if v_login is null or v_login !~ '^[a-z][a-z0-9.]{2,29}$' then raise exception 'login: de 3 a 30 letras minúsculas, sem espaço nem acento'; end if;
  if p_papel not in ('assessor','tesouraria') then raise exception 'perfil inválido'; end if;
  if exists (select 1 from public.painel_usuarios where login=v_login and papel<>p_papel) then raise exception 'este login já existe'; end if;
  v_email := v_login||'@habilispainel.crm';
  select true, auth_uid into ex, v_uid from public.painel_usuarios where login=v_login;
  if not p_ativo then update public.painel_usuarios set ativo=false, atualizado_em=now() where login=v_login and papel=p_papel; return jsonb_build_object('ok',true,'login',v_login,'ativo',false); end if;
  v_senha := 'Hab-'||translate(encode(extensions.gen_random_bytes(8),'base64'),'+/=0OIl1','abcdefgh');
  if ex is null then
    v_uid := gen_random_uuid();
    insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
      values ('00000000-0000-0000-0000-000000000000',v_uid,'authenticated','authenticated',v_email,extensions.crypt(v_senha,extensions.gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}',jsonb_build_object('nome',p_nome,'login',v_login),now(),now(),'','','','');
    insert into auth.identities(id,user_id,provider_id,provider,identity_data,created_at,updated_at) values (gen_random_uuid(),v_uid,v_uid::text,'email',jsonb_build_object('sub',v_uid::text,'email',v_email,'nome',p_nome,'email_verified',true),now(),now());
    insert into public.painel_usuarios(login,nome,cargo,papel,unidade,apps,pode_atualizar,auth_uid,primeiro_acesso,ativo) values (v_login,p_nome,p_cargo,p_papel,p_unidade,p_apps,false,v_uid,true,true);
  else
    update auth.users set encrypted_password=extensions.crypt(v_senha,extensions.gen_salt('bf')), updated_at=now() where id=v_uid;
    update public.painel_usuarios set ativo=true, primeiro_acesso=true, email_google=null, atualizado_em=now() where login=v_login and papel=p_papel;
  end if;
  return jsonb_build_object('ok',true,'login',v_login,'senha',v_senha,'nome',p_nome);
end $$;
revoke all on function public.pn_acesso(text,text,text,text,text,text[],boolean), public.pn_user(), public.rt_atualizar(), public.esc_sync(), public.rt_norm(text), public.rt_tokens(text) from public, anon, authenticated;

insert into public.rt_turmas values
 ('asf','230',2026,'6º ano','Sul'),('asf','231',2026,'7º ano','Sul'),('asf','232',2026,'8º ano','Sul'),('asf','218',2026,'9º ano','Bessa'),('asf','229',2026,'9º ano','Sul'),('asf','217',2026,'1ª série','Bessa'),('asf','233',2026,'1ª série','Sul'),('asf','219',2026,'2ª série','Bessa'),('asf','234',2026,'2ª série','Sul'),('asf','216',2026,'3ª série','Bessa'),('asf','228',2026,'3ª série','Bessa'),('asf','235',2026,'3ª série','Sul'),
 ('gk','75605',2026,'6º ano','Sul'),('gk','75606',2026,'7º ano','Sul'),('gk','75607',2026,'8º ano','Sul'),('gk','75608',2026,'9º ano','Sul'),('gk','75609',2026,'1ª série','Sul'),('gk','75604',2026,'2ª série','Sul'),('gk','75610',2026,'3ª série','Sul'),('gk','75919',2026,'9º ano','Bessa'),('gk','75921',2026,'1ª série','Bessa'),('gk','75920',2026,'2ª série','Bessa'),('gk','75922',2026,'3ª série','Bessa'),('gk','75923',2026,'3ª série','Bessa')
on conflict (fonte,tid) do nothing;
