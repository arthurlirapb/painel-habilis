-- Comercial: os dois CRMs dentro do Painel, com o login do Painel. Não altera nenhuma linha dos CRMs.
-- Os endereços antigos continuam funcionando até 04_encerrar_crm_antigo.sql.
alter table public.painel_usuarios drop constraint if exists painel_usuarios_papel_check;
alter table public.painel_usuarios add constraint painel_usuarios_papel_check check (papel in ('admin','direcao_unidade','supervisao_geral','coord_desempenho','coordenacao','aux_supervisao','assessor','tesouraria','comercial'));

-- quem é do Comercial não recebe os dados gerais dos alunos
do $$ declare f text; d text; n text; begin
  foreach f in array array['public.painel_chave()','public.olimp_dados()'] loop
    d := pg_get_functiondef(f::regprocedure);
    if d not like '%''comercial''%' then
      n := replace(d, '(''assessor'',''tesouraria'')', '(''assessor'',''tesouraria'',''comercial'')');
      if n = d then raise exception '% mudou: revisar', f; end if;
      execute n;
    end if;
  end loop;
  d := pg_get_functiondef('public.pn_acesso(text,text,text,text,text,text[],boolean)'::regprocedure);
  if d not like '%''comercial''%' then
    n := replace(d, 'p_papel not in (''assessor'',''tesouraria'')', 'p_papel not in (''assessor'',''tesouraria'',''comercial'')');
    -- quem já existe ganha os apps novos sem perder os que tem (a Tesouraria pode começar só com o CRM)
    n := replace(n, 'set ativo=true, primeiro_acesso=true, email_google=null,', 'set ativo=true, primeiro_acesso=true, email_google=null, apps=(select array_agg(distinct a) from unnest(apps||p_apps) a),');
    if n not like '%''comercial''%' or n not like '%unnest(apps||p_apps)%' then raise exception 'pn_acesso mudou: revisar'; end if;
    execute n;
  end if;
end $$;

create or replace function public.pn_crm(p_unidade text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select ('crm_'||p_unidade) = any(u.apps) from public.pn_user() u where u.id is not null), false);
$$;
create or replace function public.crm_eu(p_unidade text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.painel_usuarios := public.pn_user();
begin
  if p_unidade is null or p_unidade not in ('sul','bessa') or not pn_crm(p_unidade) then raise exception 'sem acesso a este CRM'; end if;
  return jsonb_build_object('login',r.login,'nome',case when r.login='eduarda' then 'Eduarda' else split_part(r.nome,' ',1) end);   -- mesmo nome curto que o CRM sempre gravou
end $$;

do $$ declare t text; begin
  foreach t in array array['alunos_2026','leads','turmas_2027','renegociacao'] loop
    execute format('drop policy if exists crm_painel on public.crm_%s', t);
    execute format('create policy crm_painel on public.crm_%s for all to authenticated using ((select public.pn_crm(''sul''))) with check ((select public.pn_crm(''sul'')))', t);
    execute format('drop policy if exists crm_painel on public.crm_bessa_%s', t);
    execute format('create policy crm_painel on public.crm_bessa_%s for all to authenticated using ((select public.pn_crm(''bessa''))) with check ((select public.pn_crm(''bessa'')))', t);
  end loop;
end $$;
drop policy if exists crm_painel on public.crm_config;
create policy crm_painel on public.crm_config for all to authenticated using (unidade in ('sul','bessa') and (select public.pn_crm(unidade))) with check (unidade in ('sul','bessa') and (select public.pn_crm(unidade)));

create or replace function public.crm_indicadores() returns jsonb language sql stable security definer set search_path = public as $$
  select case when pn_crm('sul') or pn_crm('bessa') or coalesce(auth.jwt()->>'email','') like '%@habilissul.crm' or coalesce(auth.jwt()->>'email','') like '%@habilisbessa.crm'
    then jsonb_build_object('gerado_em', now(), 'sul', public.crm_indicadores_unidade('sul'), 'bessa', public.crm_indicadores_unidade('bessa')) end;
$$;

-- acessos: só Arthur
create or replace function public.crm_acessos() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if (public.pn_user()).login is distinct from 'arthur' then raise exception 'só Arthur vê os acessos'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('login',login,'nome',nome,'bessa','crm_bessa'=any(apps),'sul','crm_sul'=any(apps)) order by nome),'[]') from painel_usuarios where ativo and apps && array['crm_bessa','crm_sul']);
end $$;
create or replace function public.crm_senha_definir(p_login text, p_senha text) returns void language plpgsql volatile security definer set search_path = public as $$
declare u public.painel_usuarios;
begin
  if (public.pn_user()).login is distinct from 'arthur' then raise exception 'somente o administrador redefine senhas'; end if;
  if length(coalesce(p_senha,'')) < 8 then raise exception 'a senha precisa ter pelo menos 8 caracteres'; end if;
  select * into u from painel_usuarios where login=lower(btrim(p_login)) and login<>'arthur' and ativo and apps && array['crm_bessa','crm_sul'];
  if u.id is null then raise exception 'usuário não encontrado no CRM'; end if;
  update auth.users set encrypted_password=extensions.crypt(p_senha,extensions.gen_salt('bf',10)), updated_at=now() where id=u.auth_uid;
  delete from auth.sessions where user_id=u.auth_uid;   -- derruba quem estiver dentro com a senha antiga
  update painel_usuarios set primeiro_acesso=true, atualizado_em=now() where id=u.id;   -- a pessoa cria a própria senha ao entrar
  insert into painel_log(login,acao,alvo) values ('arthur','senha redefinida',u.login);
end $$;

do $$ declare f text; begin
  foreach f in array array['crm_eu(text)','crm_acessos()','crm_senha_definir(text,text)','crm_indicadores()','pn_crm(text)'] loop
    execute 'revoke all on function public.'||f||' from public, anon'; execute 'grant execute on function public.'||f||' to authenticated'; end loop;
end $$;
revoke all on function public.pn_acesso(text,text,text,text,text,text[],boolean) from public, anon, authenticated;
