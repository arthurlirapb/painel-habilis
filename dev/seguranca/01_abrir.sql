-- PASSO 3 · parte 1: funções novas. Pode rodar antes de publicar o código: não muda nada do que está no ar.
-- Ordem: 01_abrir.sql -> publicar o código -> conferir -> 02_fechar.sql

create table if not exists public.painel_log(id bigint generated always as identity primary key, em timestamptz not null default now(), login text, acao text not null, alvo text);
create table if not exists public.painel_codigos(login text not null, source text not null, hash text not null unique, expira timestamptz not null, primary key(login, source));
alter table public.painel_log enable row level security;
alter table public.painel_codigos enable row level security;
revoke all on public.painel_log, public.painel_codigos from public, anon, authenticated;

-- ---------- quem pode ler os dados gerais ----------
create or replace function public.pn_geral() returns public.painel_usuarios language plpgsql stable security definer set search_path = public as $$
declare r public.painel_usuarios := public.pn_user();
begin
  if r.id is null then raise exception 'acesso negado'; end if;
  if r.papel in ('assessor','tesouraria','comercial') then raise exception 'perfil sem acesso aos dados gerais'; end if;
  -- papel de unidade sem unidade definida: recusa em vez de liberar tudo
  if r.unidade is null and r.papel in ('coordenacao','aux_supervisao') then raise exception 'usuário sem unidade definida'; end if;
  return r;
end $$;

-- alunos (id do ActiveSoft) de uma unidade: pela turma do cadastro ou pelas notas
create or replace function public.pn_alunos_unidade(p_un text) returns text[] language sql stable security definer set search_path = public as $$
  with tu as (select tid from rt_turmas where fonte='asf' and unidade=p_un)
  select coalesce(array_agg(distinct a), '{}') from (
    select n->>'a' a from habilis_painel_dados d, jsonb_array_elements(d.payload->'notas') n where d.source='activesoft_all' and d.chunk_key like 'notas\_v2\_%' and n->>'t' in (select tid from tu)
    union select k from habilis_painel_dados d, jsonb_each(d.payload->'alunos') e(k,v) where d.source='activesoft_all' and d.chunk_key='meta_v2' and v->>'t' in (select tid from tu)) z where a is not null;
$$;

create or replace function public.pn_ve_bloco(r public.painel_usuarios, p_source text, p_key text) returns boolean language sql immutable set search_path = public as $$
  select case when p_source='activesoft_all' and p_key='resp_v1' then 'trimestral' = any(r.apps)
              when p_source='activesoft_all' and p_key='ocorr_v1' then r.apps && array['visao','busca','ocorrencias','raiox','trimestral']
              when p_source='lize' then 'avaliacoes' = any(r.apps)
              when p_source='medalhei' then r.apps && array['olimpico','raiox','trimestral']
              else p_source in ('config','activesoft_all','geekieone_all') end;
$$;

create or replace function public.painel_blocos() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.painel_usuarios := public.pn_geral();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('source',source,'chunk_key',chunk_key) order by source,chunk_key),'[]') from habilis_painel_dados where pn_ve_bloco(r,source,chunk_key));
end $$;

-- um bloco dos dados, já recortado para a unidade de quem pede
create or replace function public.painel_bloco(p_source text, p_key text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.painel_usuarios := public.pn_geral(); p jsonb; un text := r.unidade; al text[]; ta text[]; tg text[];
begin
  if not pn_ve_bloco(r,p_source,p_key) then raise exception 'sem acesso a este bloco'; end if;
  select payload into p from habilis_painel_dados where source=p_source and chunk_key=p_key;
  if p is null then return null; end if;
  if p_source='config' and p_key='inativos' then return p - 'detalhe' - 'manuais'; end if;   -- nomes e motivos não saem do banco
  if un is null or p_source in ('config','lize') then return p; end if;
  if p_source='geekieone_all' then
    select coalesce(array_agg(tid),'{}') into tg from rt_turmas where fonte='gk' and unidade=un;
    if p_key like 'acts\_v2\_%' then
      return jsonb_build_object('acts', coalesce((select jsonb_agg(a order by o) from jsonb_array_elements(p->'acts') with ordinality z(a,o) where a->>'grp' = any(tg)),'[]'));
    elsif p_key='meta_v2' then
      return p || jsonb_build_object(
        'groups', coalesce((select jsonb_agg(g) from jsonb_array_elements(p->'groups') g where g->>'id' = any(tg)),'[]'),
        'students', coalesce((select jsonb_object_agg(k,v) from jsonb_each(p->'students') e(k,v) where k in (
            select s->>'m' from habilis_painel_dados d, jsonb_array_elements(d.payload->'acts') a, jsonb_array_elements(a->'students') s where d.source='geekieone_all' and d.chunk_key like 'acts\_v2\_%' and a->>'grp' = any(tg))),'{}'));
    end if;
  elsif p_source='activesoft_all' then
    select coalesce(array_agg(tid),'{}') into ta from rt_turmas where fonte='asf' and unidade=un;
    if p_key like 'notas\_v2\_%' then return jsonb_build_object('notas', coalesce((select jsonb_agg(n order by o) from jsonb_array_elements(p->'notas') with ordinality z(n,o) where n->>'t' = any(ta)),'[]'));
    elsif p_key like 'rec\_v1\_%' then return p || jsonb_build_object('rec', coalesce((select jsonb_agg(n) from jsonb_array_elements(p->'rec') n where n->>'t' = any(ta)),'[]'));
    elsif p_key like 'freq\_v1\_%' then return jsonb_build_object('diarios', coalesce((select jsonb_agg(n) from jsonb_array_elements(p->'diarios') n where n->>'t' = any(ta)),'[]'));
    end if;
    al := pn_alunos_unidade(un);
    if p_key='meta_v2' then return jsonb_build_object(
        'alunos', coalesce((select jsonb_object_agg(k,v) from jsonb_each(p->'alunos') e(k,v) where k = any(al)),'{}'),
        'discs', coalesce((select jsonb_object_agg(k,v) from jsonb_each(p->'discs') e(k,v) where k = any(ta)),'{}'),
        'fases', coalesce((select jsonb_object_agg(k,v) from jsonb_each(p->'fases') e(k,v) where k = any(ta)),'{}'),
        'catalog', coalesce((select jsonb_agg(c) from jsonb_array_elements(p->'catalog') c where c->>'turma' = any(ta)),'[]'));
    elsif p_key='ocorr_v1' then return jsonb_build_object('ocorrencias', coalesce((select jsonb_agg(n) from jsonb_array_elements(p->'ocorrencias') n where n->>'a' = any(al)),'[]'));
    elsif p_key='resp_v1' then
      p := p || jsonb_build_object('alunos', coalesce((select jsonb_object_agg(k,v) from jsonb_each(p->'alunos') e(k,v) where k = any(al)),'{}'));
      return p || jsonb_build_object('resp', coalesce((select jsonb_object_agg(k,v) from jsonb_each(p->'resp') e(k,v) where k in (select x from jsonb_each(p->'alunos') a(i,w), unnest(array[w->>'p',w->>'m',w->>'r']) x)),'{}'));
    end if;
  elsif p_source='medalhei' then return p;   -- lista do Medalhei não traz a unidade; só chega a quem tem o app
  end if;
  raise exception 'bloco sem regra de unidade: %/%', p_source, p_key;   -- bloco novo: recusa até ganhar regra
end $$;

create or replace function public.painel_retratos() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.pn_geral();
  return (select coalesce(jsonb_object_agg(source,em),'{}') from (select source, max(updated_at) em from habilis_painel_dados where source<>'config' group by source) z);
end $$;

-- ---------- textos cifrados: abrem e fecham no servidor ----------
create or replace function public.pn_cifra(t text) returns text language sql volatile security definer set search_path = public as $$
  select case when nullif(btrim(t),'') is null then null else encode(extensions.pgp_sym_encrypt(btrim(t),(select v from habilis_segredos where k='painel_pw'),'compress-algo=1, cipher-algo=aes256'),'base64') end;
$$;
create or replace function public.pn_abre(t text) returns text language plpgsql stable security definer set search_path = public as $$
begin
  if nullif(t,'') is null then return null; end if;
  return extensions.pgp_sym_decrypt(decode(t,'base64'),(select v from habilis_segredos where k='painel_pw'));
exception when others then return '(não foi possível abrir a observação)';
end $$;
create or replace function public.painel_cifrar(p_texto text) returns text language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.pn_geral();
  if length(p_texto) > 8000 then raise exception 'texto longo demais'; end if;
  return pn_cifra(p_texto);
end $$;
create or replace function public.olimp_textos() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.painel_usuarios := public.pn_geral();
begin
  return (select coalesce(jsonb_object_agg(id, pn_abre(texto_enc)),'{}') from olimp_acomp where nullif(texto_enc,'') is not null and (r.unidade is null or turma like '% '||r.unidade));
end $$;

-- ---------- agendamentos da Busca Ativa ----------
create or replace function public.pn_agenda_linha(b public.habilis_busca_ativa) returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(b) - 'obs_enc' || jsonb_build_object('obs', pn_abre(b.obs_enc));
$$;
create or replace function public.agenda_listar() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.painel_usuarios := public.pn_geral();
begin
  if not 'busca' = any(r.apps) then return '[]'; end if;
  return (select coalesce(jsonb_agg(pn_agenda_linha(b) order by b.agendado_em desc),'[]') from habilis_busca_ativa b where r.unidade is null or b.turma like '% '||r.unidade);
end $$;
create or replace function public.agenda_salvar(p jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r public.painel_usuarios := public.pn_geral(); b public.habilis_busca_ativa;
begin
  if not 'busca' = any(r.apps) then raise exception 'sem acesso à Busca Ativa'; end if;
  if coalesce(p->>'aluno_hash','') !~ '^[0-9a-f]{64}$' then raise exception 'aluno inválido'; end if;
  if coalesce(p->>'turma','') !~ '^[1-9][ºª][A-Z] (Bessa|Sul)$' then raise exception 'turma inválida'; end if;
  if r.unidade is not null and p->>'turma' not like '% '||r.unidade then raise exception 'turma de outra unidade'; end if;
  if length(coalesce(p->>'obs','')) > 2000 then raise exception 'observação longa demais (máximo de 2.000 caracteres)'; end if;
  insert into habilis_busca_ativa(aluno_hash,turma,semana_ref,agendado_para,status,obs_enc)
    values (p->>'aluno_hash',p->>'turma',nullif(p->>'semana_ref','')::date,nullif(p->>'agendado_para','')::date,'agendado',pn_cifra(p->>'obs')) returning * into b;
  insert into painel_log(login,acao,alvo) values (r.login,'agenda: novo',b.id::text);
  return pn_agenda_linha(b);
end $$;
create or replace function public.agenda_situacao(p_id bigint, p_status text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r public.painel_usuarios := public.pn_geral(); b public.habilis_busca_ativa;
begin
  if not 'busca' = any(r.apps) then raise exception 'sem acesso à Busca Ativa'; end if;
  if p_status is null or p_status not in ('agendado','realizado','cancelado') then raise exception 'situação inválida'; end if;
  update habilis_busca_ativa set status=p_status, updated_at=now() where id=p_id and (r.unidade is null or turma like '% '||r.unidade) returning * into b;
  if b.id is null then raise exception 'agendamento não encontrado'; end if;
  insert into painel_log(login,acao,alvo) values (r.login,'agenda: '||p_status,b.id::text);
  return pn_agenda_linha(b);
end $$;

-- ---------- atualização dos dados com código temporário ----------
-- O favorito roda dentro do ActiveSoft, da Geekie, da Lize ou do Medalhei, onde não há login do Painel.
-- Por isso quem pode atualizar recebe um código: vale 60 minutos, só para um sistema, e morre ao publicar.
create or replace function public.atualizacao_codigo(p_source text) returns text language plpgsql volatile security definer set search_path = public as $$
declare r public.painel_usuarios := public.pn_geral(); c text := encode(extensions.gen_random_bytes(10),'hex');
begin
  if not coalesce(r.pode_atualizar,false) then raise exception 'você não pode atualizar os dados'; end if;
  if p_source is null or p_source not in ('geekieone_all','activesoft_all','medalhei','lize') then raise exception 'sistema inválido'; end if;
  delete from painel_codigos where expira < now();
  insert into painel_codigos(login,source,hash,expira) values (r.login,p_source,encode(extensions.digest(c,'sha256'),'hex'),now()+interval '60 minutes')
    on conflict (login,source) do update set hash=excluded.hash, expira=excluded.expira;
  insert into painel_log(login,acao,alvo) values (r.login,'atualização: código',p_source);
  return c;
end $$;
create or replace function public.pn_codigo(p_source text, p_codigo text) returns text language plpgsql stable security definer set search_path = public as $$
declare v text;
begin
  select c.login into v from painel_codigos c join painel_usuarios u on u.login=c.login and u.ativo and u.pode_atualizar
    where c.source=p_source and c.expira>now() and c.hash=encode(extensions.digest(lower(btrim(coalesce(p_codigo,''))),'sha256'),'hex');
  if v is null then raise exception 'Código inválido ou vencido. Volte ao Painel e gere outro.'; end if;
  return v;
end $$;
create or replace function public.atualizacao_conferir(p_source text, p_codigo text) returns boolean language plpgsql stable security definer set search_path = public as $$
begin perform pn_codigo(p_source,p_codigo); return true; end $$;
create or replace function public.atualizacao_preparar(p_source text, p_codigo text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin perform pn_codigo(p_source,p_codigo); return habilis_preparar_staging(p_source,(select v from habilis_segredos where k='promo_token')); end $$;
create or replace function public.atualizacao_enviar(p_source text, p_codigo text, p_key text, p_payload jsonb) returns void language plpgsql volatile security definer set search_path = public as $$
begin
  perform pn_codigo(p_source,p_codigo);
  if coalesce(p_key,'') !~ '^[a-z0-9_]{2,30}$' or jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'bloco inválido'; end if;
  if length(p_payload::text) > 1500000 then raise exception 'bloco grande demais'; end if;
  if (select count(*) from habilis_staging where source=p_source) >= 300 then raise exception 'blocos demais'; end if;
  delete from habilis_staging where source=p_source and chunk_key=p_key;   -- reenvio do mesmo bloco não duplica
  insert into habilis_staging(source,chunk_key,payload) values (p_source,p_key,p_payload);
end $$;
create or replace function public.atualizacao_publicar(p_source text, p_codigo text, p_data date) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_login text := pn_codigo(p_source,p_codigo); j jsonb;
begin
  if p_data is null or p_data not between current_date-2 and current_date+1 then raise exception 'data inválida'; end if;
  j := habilis_promover_retrato(p_source,p_data,(select v from habilis_segredos where k='promo_token'));
  delete from painel_codigos where login=v_login and source=p_source;
  insert into painel_log(login,acao,alvo) values (v_login,'atualização: publicada',p_source||' '||coalesce(j->>'chunks','?')||' blocos');
  return j;
end $$;

-- ---------- permissões ----------
do $$ declare f text; begin
  foreach f in array array['pn_geral()','pn_alunos_unidade(text)','pn_ve_bloco(public.painel_usuarios,text,text)','pn_cifra(text)','pn_abre(text)','pn_agenda_linha(public.habilis_busca_ativa)','pn_codigo(text,text)'] loop execute 'revoke all on function public.'||f||' from public, anon, authenticated'; end loop;
  foreach f in array array['painel_blocos()','painel_bloco(text,text)','painel_retratos()','painel_cifrar(text)','olimp_textos()','agenda_listar()','agenda_salvar(jsonb)','agenda_situacao(bigint,text)','atualizacao_codigo(text)'] loop
    execute 'revoke all on function public.'||f||' from public, anon'; execute 'grant execute on function public.'||f||' to authenticated'; end loop;
  foreach f in array array['atualizacao_conferir(text,text)','atualizacao_preparar(text,text)','atualizacao_enviar(text,text,text,jsonb)','atualizacao_publicar(text,text,date)'] loop
    execute 'revoke all on function public.'||f||' from public'; execute 'grant execute on function public.'||f||' to anon, authenticated'; end loop;
end $$;
