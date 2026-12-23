-- ===== Assessoria =====
create or replace function public.as_usuario() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare r painel_usuarios := pn_user(); v_as int;
begin
  if r.id is null or not 'assessoria' = any(r.apps) then return null; end if;
  if r.papel='assessor' then select id into v_as from as_equipe where login=r.login and ativo; if v_as is null then return null; end if; end if;
  return jsonb_build_object('login',r.login,'nome',r.nome,'papel',r.papel,'unidade',r.unidade,'gestor',r.papel<>'assessor' and r.login in ('arthur','emilly'),'admin',r.login='arthur','assessor',v_as);
end $$;
create or replace function public.as_pode(p_aluno text) returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((select (u->>'gestor')::boolean or exists (select 1 from as_carteira c where c.aluno=p_aluno and c.assessor=(u->>'assessor')::int) from (select as_usuario() u) z where u is not null),false) $$;
create or replace function public.as_educfis(d text) returns boolean language sql immutable set search_path to 'public' as $$ select rt_norm(d) ~ '^(ed|educacao)[a-z ]* fisica' $$;

create or replace function public.as_grupos() returns jsonb language sql stable security definer set search_path to 'public' as $$
  with n as (select ano,serie,unidade,tri,avg(greatest(media,coalesce(rec,media))) media,avg(ae1) ae1,avg(ae2) ae2,avg(aq) aq from rt_notas where not as_educfis(disc) group by grouping sets ((ano,serie,unidade,tri),(ano,serie,unidade),(ano,unidade,tri),(ano,unidade),(ano,tri),(ano))),
  g as (select ano,serie,unidade,sum(atrib) atr,sum(fez) fez,sum(resp) resp,sum(acertos) ac from rt_geekie group by grouping sets ((ano,serie,unidade),(ano,unidade),(ano))),
  f as (select ano,serie,unidade,sum(p) p,sum(f+j) fa from rt_freq group by grouping sets ((ano,serie,unidade),(ano,unidade),(ano)))
  select coalesce(jsonb_agg(jsonb_build_object('ano',n.ano,'s',n.serie,'u',n.unidade,'tri',n.tri,'media',round(n.media,2),'ae1',round(n.ae1,2),'ae2',round(n.ae2,2),'aq',round(n.aq,2),
    'eng',case when n.tri is null and g.atr>0 then round(g.fez::numeric/g.atr,4) end,'ac',case when n.tri is null and g.resp>0 then round(g.ac::numeric/g.resp,4) end,'pres',case when n.tri is null and f.p+f.fa>0 then round(f.p::numeric/(f.p+f.fa),4) end)),'[]')
  from n left join g on g.ano=n.ano and g.serie is not distinct from n.serie and g.unidade is not distinct from n.unidade left join f on f.ano=n.ano and f.serie is not distinct from n.serie and f.unidade is not distinct from n.unidade $$;

create or replace function public.as_dados() returns jsonb language plpgsql security definer set search_path to 'public' set statement_timeout to '60s' as $$
declare me jsonb := as_usuario(); ids text[]; g boolean; v_sem date;
begin
  if me is null then raise exception 'sem acesso ao app Assessoria'; end if;
  perform rt_atualizar(); perform esc_sync();
  g := (me->>'gestor')::boolean;
  select coalesce(array_agg(e.id),'{}') into ids from esc_alunos e left join as_carteira c on c.aluno=e.id
    where e.ativo and e.serie in ('9º ano','1ª série','2ª série','3ª série') and (g or c.assessor=(me->>'assessor')::int);
  select max(semana) into v_sem from rt_geekie where atrib>0 and semana <= (now() at time zone 'America/Fortaleza')::date - 6;
  return jsonb_build_object('eu',me,'extraido',(select info->>'extraido_em' from rt_base where k='base'),'semana_geekie',v_sem,
    'equipe',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'cod',q.cod,'nome',q.nome,'u',q.unidade,'series',q.series,'turnos',q.turnos,'login',case when g then q.login end,'n',(select count(*) from as_carteira c join esc_alunos e on e.id=c.aluno and e.ativo where c.assessor=q.id)) order by q.unidade,length(q.cod),q.cod) from as_equipe q where q.ativo and (g or q.id=(me->>'assessor')::int)),'[]'),
    'alunos',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'n',e.nome,'u',e.unidade,'s',e.serie,'asf',e.aid is not null,'gk',e.gid is not null,'ass',c.assessor,'dia',c.dia,'hora',c.hora,'comp',coalesce(c.compromissos,'[]'),'meta',c.meta,
        'ctx',ct.ctx,'res',case when ct.ctx is not null then jsonb_build_object('media',nt.media,'ae1',nt.ae1,'ae2',nt.ae2,'aq',nt.aq,'baixas',nt.baixas,'red',nt.red,'eng',gk.eng,'ac',gk.ac,'pres',fr.pres) end,
        'gks',gs.x) order by e.nome)
      from esc_alunos e left join as_carteira c on c.aluno=e.id
      left join lateral (select jsonb_build_object('ano',ano,'s',serie,'u',unidade) ctx, ano, serie, unidade from rt_notas where aid=e.aid order by ano desc, tri desc limit 1) ct on true
      left join lateral (select round(avg(m),2) media, round(avg(ae1),2) ae1, round(avg(ae2),2) ae2, round(avg(aq),2) aq, count(*) filter (where m<7) baixas, round(avg(m) filter (where rt_norm(disc) like 'redacao%'),2) red
        from (select disc, avg(greatest(media,coalesce(rec,media))) m, avg(ae1) ae1, avg(ae2) ae2, avg(aq) aq from rt_notas r where r.aid=e.aid and r.ano=ct.ano and not as_educfis(disc) group by disc) z where m is not null) nt on true
      left join lateral (select case when sum(atrib)>0 then round(sum(fez)::numeric/sum(atrib),4) end eng, case when sum(resp)>0 then round(sum(acertos)::numeric/sum(resp),4) end ac from rt_geekie r where r.gid=e.gid and r.ano=(select max(ano) from rt_geekie where gid=e.gid)) gk on true
      left join lateral (select case when sum(p+f+j)>0 then round(sum(p)::numeric/sum(p+f+j),4) end pres from rt_freq r where r.aid=e.aid and r.ano=ct.ano) fr on true
      left join lateral (select jsonb_build_object('atr',sum(atrib),'fez',sum(fez),'resp',sum(resp),'ac',sum(acertos)) x from rt_geekie r where r.gid=e.gid and r.semana=v_sem having sum(atrib)>0) gs on true
      where e.id=any(ids)),'[]'),
    'grupos',as_grupos(),
    'cronos',coalesce((select jsonb_agg(jsonb_build_object('id',id,'a',aluno,'sem',semana,'val',validado,'exp',exportado_em,'drv',drive_status,'url',drive_url,'em',atualizado_em)) from (select distinct on (aluno) * from as_cronogramas where aluno=any(ids) order by aluno, semana desc) z),'[]'),
    'atends',coalesce((select jsonb_agg(jsonb_build_object('a',aluno,'sem',semana,'pres',presente,'sf',semaforo,'enc',encaminhamento)) from as_atendimentos where aluno=any(ids) and semana > (now() at time zone 'America/Fortaleza')::date - 70),'[]'))
    || case when g then jsonb_build_object('drive',(select jsonb_build_object('ligado',exists (select 1 from habilis_segredos where k='assessoria_drive_url'))),
        'gk_livres',coalesce((select jsonb_agg(jsonb_build_object('gid',n.gid,'n',n.nome,'s',x.serie,'u',x.unidade) order by n.nome) from rt_gk_nomes n join lateral (select serie,unidade from rt_geekie r where r.gid=n.gid order by ano desc limit 1) x on true where not exists (select 1 from esc_alunos o where o.gid=n.gid)),'[]')) else '{}'::jsonb end;
end $$;

create or replace function public.as_aluno(p_aluno text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare e esc_alunos%rowtype; ct record;
begin
  if not as_pode(p_aluno) then raise exception 'este aluno não é da sua carteira'; end if;
  select * into e from esc_alunos where id=p_aluno;
  select ano, serie, unidade into ct from rt_notas where aid=e.aid order by ano desc, tri desc limit 1;
  return jsonb_build_object('id',e.id,'n',e.nome,'s',e.serie,'u',e.unidade,
    'ctx',case when ct.ano is not null then jsonb_build_object('ano',ct.ano,'s',ct.serie,'u',ct.unidade) end,
    'notas',coalesce((select jsonb_agg(jsonb_build_object('ano',ano,'disc',disc,'tri',tri,'ae1',ae1,'ae2',ae2,'aq',aq,'media',media,'rec',rec) order by disc,tri) from rt_notas where aid=e.aid),'[]'),
    'ref',coalesce((select jsonb_agg(jsonb_build_object('disc',disc,'tri',tri,'t',t,'o',o)) from (select disc,tri,round(avg(greatest(media,coalesce(rec,media))) filter (where unidade=ct.unidade),2) t, round(avg(greatest(media,coalesce(rec,media))) filter (where unidade<>ct.unidade),2) o from rt_notas where ano=ct.ano and serie=ct.serie group by disc,tri) z),'[]'),
    'freq',coalesce((select jsonb_agg(jsonb_build_object('ano',ano,'disc',disc,'tri',tri,'p',p,'f',f,'j',j) order by disc,tri) from rt_freq where aid=e.aid),'[]'),
    'gk_sem',coalesce((select jsonb_agg(jsonb_build_object('sem',semana,'atr',atr,'fez',fez,'resp',resp,'ac',ac) order by semana) from (select semana,sum(atrib) atr,sum(fez) fez,sum(resp) resp,sum(acertos) ac from rt_geekie where gid=e.gid group by semana) z),'[]'),
    'gk_disc',coalesce((select jsonb_agg(jsonb_build_object('disc',disc,'atr',atr,'fez',fez,'resp',resp,'ac',ac) order by disc) from (select disc,sum(atrib) atr,sum(fez) fez,sum(resp) resp,sum(acertos) ac from rt_geekie where gid=e.gid and ano=(select max(ano) from rt_geekie where gid=e.gid) group by disc) z),'[]'),
    'red',red_pacote(array[e.id]) || jsonb_build_object('ent',e.entrada),
    'lab',case when e.grupo is not null and e.unidade='Bessa' then jsonb_build_object('g',e.grupo,'rank',(select count(*) from esc_alunos o where o.ativo and o.unidade=e.unidade and o.serie=e.serie and o.grupo=e.grupo and (o.nome,o.id)<(e.nome,e.id)),
        'n',(select jsonb_object_agg(serie,n) from (select serie,count(*) n from esc_alunos o where o.ativo and o.unidade=e.unidade and o.grupo=e.grupo group by serie) z)) end,
    'atends',coalesce((select jsonb_agg(to_jsonb(a)-'por' order by semana desc) from as_atendimentos a where aluno=e.id),'[]'),
    'cronos',coalesce((select jsonb_agg(to_jsonb(c) order by semana desc) from (select * from as_cronogramas where aluno=e.id order by semana desc limit 3) c),'[]'));
end $$;

create or replace function public.as_acao(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := as_usuario(); a text := p->>'acao'; l text; al text := p->>'aluno'; v_sem date := (p->>'semana')::date; r as_cronogramas%rowtype; v_nome text; g boolean; x jsonb;
begin
  if me is null then raise exception 'sem acesso ao app Assessoria'; end if;
  l := me->>'login'; g := (me->>'gestor')::boolean;
  if al is not null and not as_pode(al) then raise exception 'este aluno não é da sua carteira'; end if;
  if v_sem is not null and extract(isodow from v_sem)<>1 then raise exception 'a semana começa na segunda-feira'; end if;
  if al is null and a in ('crono_salvar','crono_validar','crono_exportado','atend_salvar','aluno_config','geekie_vincular') then raise exception 'escolha o aluno'; end if;
  if a='crono_salvar' then
    if jsonb_typeof(p->'blocos')<>'array' or jsonb_array_length(p->'blocos')>120 or length(p::text)>120000 then raise exception 'cronograma inválido'; end if;
    if exists (select 1 from as_cronogramas where aluno=al and semana<v_sem and not validado) then raise exception 'valide primeiro o cronograma da semana anterior'; end if;
    select coalesce((select q.nome from as_carteira c join as_equipe q on q.id=c.assessor where c.aluno=al), me->>'nome') into v_nome;
    insert into as_cronogramas(aluno,semana,blocos,frase,geekie,assessor_nome,por) values (al,v_sem,p->'blocos',coalesce((p->>'frase')::int,0),p->'geekie',v_nome,l)
      on conflict (aluno,semana) do update set blocos=excluded.blocos,frase=excluded.frase,geekie=excluded.geekie,assessor_nome=excluded.assessor_nome,por=excluded.por,atualizado_em=now(),validado=false,validacao=null returning * into r;
    return to_jsonb(r);
  elsif a='crono_validar' then
    update as_cronogramas set validado=true, validacao=p->'validacao', validado_por=l, validado_em=now() where aluno=al and semana=v_sem returning * into r;
    if r.id is null then raise exception 'cronograma não encontrado'; end if;
    return to_jsonb(r);
  elsif a='crono_exportado' then
    update as_cronogramas set exportado_em=now(), drive_status=case when drive_status='salvo' and atualizado_em<exportado_em then drive_status else 'pendente' end where aluno=al and semana=v_sem returning * into r;
    return to_jsonb(r);
  elsif a='atend_salvar' then
    insert into as_atendimentos(aluno,assessor,semana,data,presente,semaforo,anterior,problema,intervencao,aluno_diz,combinado,encaminhamento,por)
      values (al,(select assessor from as_carteira where aluno=al),v_sem,(p->>'data')::date,(p->>'presente')::boolean,nullif(p->>'semaforo',''),nullif(trim(p->>'anterior'),''),nullif(trim(p->>'problema'),''),nullif(trim(p->>'intervencao'),''),nullif(trim(p->>'aluno_diz'),''),nullif(trim(p->>'combinado'),''),nullif(trim(p->>'encaminhamento'),''),l)
      on conflict (aluno,semana) do update set data=excluded.data,presente=excluded.presente,semaforo=excluded.semaforo,anterior=excluded.anterior,problema=excluded.problema,intervencao=excluded.intervencao,aluno_diz=excluded.aluno_diz,combinado=excluded.combinado,encaminhamento=excluded.encaminhamento,por=excluded.por,em=now();
    return jsonb_build_object('ok',true);
  elsif a='aluno_config' then
    if jsonb_typeof(coalesce(p->'comp','[]'))<>'array' or length(coalesce(p->>'comp',''))>6000 then raise exception 'compromissos inválidos'; end if;
    insert into as_carteira(aluno,dia,hora,compromissos,meta,por) values (al,(p->>'dia')::int,nullif(p->>'hora',''),coalesce(p->'comp','[]'),nullif(trim(p->>'meta'),''),l)
      on conflict (aluno) do update set dia=case when p ? 'dia' then excluded.dia else as_carteira.dia end, hora=case when p ? 'hora' then excluded.hora else as_carteira.hora end,
        compromissos=case when p ? 'comp' then excluded.compromissos else as_carteira.compromissos end, meta=case when p ? 'meta' then excluded.meta else as_carteira.meta end, por=l, em=now();
    return jsonb_build_object('ok',true);
  end if;
  if not g then raise exception 'só Arthur e Emilly alteram a equipe'; end if;
  if a='carteira' then
    for x in select * from jsonb_array_elements(p->'itens') loop
      if x->>'ass' is not null and not exists (select 1 from as_equipe q join esc_alunos e on e.id=x->>'a' and e.unidade=q.unidade where q.id=(x->>'ass')::int and q.ativo) then raise exception 'assessor de outra unidade'; end if;
      insert into as_carteira(aluno,assessor,dia,hora,por) values (x->>'a',(x->>'ass')::int,(x->>'dia')::int,x->>'hora',l)
        on conflict (aluno) do update set assessor=excluded.assessor,dia=excluded.dia,hora=excluded.hora,por=l,em=now();
    end loop;
    return jsonb_build_object('ok',true);
  elsif a='equipe_salvar' then
    if p->>'id' is null then insert into as_equipe(cod,nome,unidade,series,turnos,atualizado_por) values (upper(trim(p->>'cod')),trim(p->>'nome'),p->>'u',array(select jsonb_array_elements_text(p->'series')),p->'turnos',l);
    else update as_equipe set nome=trim(p->>'nome'),series=array(select jsonb_array_elements_text(p->'series')),turnos=p->'turnos',atualizado_por=l,atualizado_em=now() where id=(p->>'id')::int;
      update painel_usuarios u set nome=trim(p->>'nome'), atualizado_em=now() from as_equipe q where q.id=(p->>'id')::int and u.login=q.login and u.papel='assessor'; end if;
    return jsonb_build_object('ok',true);
  elsif a='geekie_vincular' then
    update esc_alunos set gid=nullif(p->>'gid',''), gid_manual=true where id=al;
    return jsonb_build_object('ok',true);
  end if;
  raise exception 'ação inválida';
end $$;

-- cria (ou redefine) o acesso de um assessor: só Arthur
create or replace function public.as_acesso(p_equipe int, p_login text, p_ativo boolean default true) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := as_usuario(); q as_equipe%rowtype; v_login text := lower(trim(p_login)); r jsonb;
begin
  if me is null or not (me->>'admin')::boolean then raise exception 'só Arthur cria acessos'; end if;
  select * into q from as_equipe where id=p_equipe and ativo;
  if q.id is null then raise exception 'assessor não encontrado'; end if;
  if q.login is not null and q.login<>v_login then raise exception 'este assessor já usa o login %', q.login; end if;
  if q.login is null and exists (select 1 from painel_usuarios where login=v_login) then raise exception 'este login já existe'; end if;
  r := pn_acesso(v_login,q.nome,'Assessoria · Habilis '||q.unidade,'assessor',q.unidade,array['assessoria','calendario','horarios'],p_ativo);
  if q.login is null then update as_equipe set login=v_login where id=q.id; end if;
  return r;
end $$;

-- Drive: endereço do script e código secreto ficam no banco; só Arthur grava, ninguém lê pelo app
create or replace function public.as_drive_config(p_url text) returns jsonb language plpgsql security definer set search_path to 'public','extensions' as $$
declare me jsonb := public.as_usuario(); v text;
begin
  if me is null or not (me->>'admin')::boolean then raise exception 'só Arthur configura o Drive'; end if;
  select s.v into v from public.habilis_segredos s where s.k='assessoria_drive_token';
  if v is null then v := encode(extensions.gen_random_bytes(24),'hex'); insert into public.habilis_segredos(k,v) values ('assessoria_drive_token',v); end if;
  if coalesce(p_url,'')<>'' then
    if p_url !~ '^https://script\.google\.com/(a/macros/[a-z0-9.-]+|macros)/s/[A-Za-z0-9_-]+/exec$' then raise exception 'o endereço precisa começar com https://script.google.com e terminar em /exec'; end if;
    insert into public.habilis_segredos(k,v) values ('assessoria_drive_url',p_url) on conflict (k) do update set v=excluded.v, updated_at=now();
  end if;
  return jsonb_build_object('token',v,'ligado',exists (select 1 from public.habilis_segredos where k='assessoria_drive_url'));
end $$;
-- usada pela função de borda: confere se quem pediu pode ver o aluno e devolve as pastas
create or replace function public.as_drive_preparar(p_id bigint) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare c as_cronogramas%rowtype; e esc_alunos%rowtype;
begin
  select * into c from as_cronogramas where id=p_id; 
  if c.id is null or not as_pode(c.aluno) then raise exception 'cronograma fora da sua carteira'; end if;
  select * into e from esc_alunos where id=c.aluno;
  return jsonb_build_object('turma','Habilis '||e.unidade||' - '||e.serie,'aluno',e.nome,'arquivo',e.nome||' - Semana de '||to_char(c.semana,'YYYY-MM-DD')||'.pdf','semana',c.semana);
end $$;
create or replace function public.as_drive_marcar(p_id bigint, p_ok boolean, p_url text, p_erro text) returns void language sql security definer set search_path to 'public' as $$
  update as_cronogramas set drive_status=case when p_ok then 'salvo' else 'erro' end, drive_url=coalesce(p_url,drive_url), drive_erro=left(p_erro,300) where id=p_id $$;

do $$ declare f text; begin
  foreach f in array array['as_usuario()','as_pode(text)','as_educfis(text)','as_grupos()','as_drive_marcar(bigint,boolean,text,text)'] loop execute 'revoke all on function public.'||f||' from public, anon, authenticated'; end loop;
  execute 'grant execute on function public.as_drive_marcar(bigint,boolean,text,text) to service_role';
  foreach f in array array['as_dados()','as_aluno(text)','as_acao(jsonb)','as_acesso(int,text,boolean)','as_drive_config(text)','as_drive_preparar(bigint)'] loop execute 'revoke all on function public.'||f||' from public, anon'; execute 'grant execute on function public.'||f||' to authenticated'; end loop; end $$;
