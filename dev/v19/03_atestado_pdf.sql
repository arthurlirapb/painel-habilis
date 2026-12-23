-- v19 (23/12/2026): a coordenação anexa o atestado em PDF, que vai direto para uma pasta restrita no Google Drive.
-- O arquivo não fica no banco: aqui só entram o id do Drive, quem enviou e quando.
alter table public.at_atestados add column if not exists pdf_id text, add column if not exists pdf_url text, add column if not exists pdf_kb int, add column if not exists pdf_por text, add column if not exists pdf_em timestamptz;

create or replace function public.at_usuario() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare r painel_usuarios := pn_user();
begin
  if r.id is null or not 'atestados' = any(r.apps) then return null; end if;
  return jsonb_build_object('login',r.login,'nome',r.nome,'unidade',r.unidade,'papel',r.papel,'registra', r.papel in ('admin','coordenacao','aux_supervisao'),'encaminha', r.papel in ('admin','coordenacao'),'anexa', r.papel in ('admin','coordenacao'),'aplica', r.papel in ('admin','aux_supervisao'),'excecao', r.login='arthur','tesouraria', r.papel in ('admin','tesouraria'),'so_tes', r.papel='tesouraria');
end $$;

create or replace function public.at_dados() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := at_usuario();
begin
  if me is null then raise exception 'sem acesso ao app Atestados'; end if;
  if (me->>'so_tes')::boolean then  -- a tesouraria vê só as provas pagas: nada de atestados nem de motivos
    return jsonb_build_object('eu',me,'alunos','[]'::jsonb,'atestados','[]'::jsonb,'nomes','{}'::jsonb,'repos',coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('n',e.nome,'s',e.serie,'u',e.unidade) order by t.data_reposicao nulls last,e.nome) from at_reposicoes t join esc_alunos e on e.id=t.aluno where not t.isento and (me->>'unidade' is null or e.unidade=me->>'unidade')),'[]'));
  end if;
  perform esc_sync();
  return jsonb_build_object('eu',me,'drive',exists (select 1 from habilis_segredos where k='assessoria_drive_url'),'tes_login',(select jsonb_agg(jsonb_build_object('login',login,'nome',nome,'u',unidade,'ativo',ativo)) from painel_usuarios where papel='tesouraria'),
    'alunos',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'n',e.nome,'s',e.serie,'u',e.unidade,'dia',c.dia,'hora',c.hora,'ass',q.nome) order by e.nome) from esc_alunos e left join as_carteira c on c.aluno=e.id left join as_equipe q on q.id=c.assessor where e.ativo and (me->>'unidade' is null or e.unidade=me->>'unidade')),'[]'),
    'atestados',coalesce((select jsonb_agg((to_jsonb(t)-'pdf_id'-'pdf_url')||jsonb_build_object('n',e.nome,'s',e.serie,'u',e.unidade,'pdf',t.pdf_id is not null) order by t.id desc) from at_atestados t join esc_alunos e on e.id=t.aluno where not t.cancelado and (me->>'unidade' is null or e.unidade=me->>'unidade')),'[]'),
    'repos',coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('n',e.nome,'s',e.serie,'u',e.unidade) order by t.data_prova,e.nome) from at_reposicoes t join esc_alunos e on e.id=t.aluno where me->>'unidade' is null or e.unidade=me->>'unidade'),'[]'),
    'nomes',(select jsonb_object_agg(login,nome) from painel_usuarios));
end $$;

-- antes de enviar: confere quem é e devolve a pasta e o nome do arquivo
create or replace function public.at_pdf_preparar(p_id bigint) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me jsonb := at_usuario(); t at_atestados%rowtype; e esc_alunos%rowtype;
begin
  if me is null or not (me->>'anexa')::boolean then raise exception 'só a coordenação anexa o atestado'; end if;
  select * into t from at_atestados where id=p_id and not cancelado;
  select * into e from esc_alunos where id=t.aluno;
  if t.id is null or (me->>'unidade' is not null and e.unidade is distinct from me->>'unidade') then raise exception 'atestado não encontrado'; end if;
  -- nome pedido pelo Arthur (23/12/2026): Nome Completo (2ª Série - Habilis Bessa) - 24/11/2026 a 26/11/2026
  return jsonb_build_object('turma','Habilis '||e.unidade||' - '||e.serie,'aluno',e.nome,'por',me->>'login','antigo',t.pdf_id,
    'arquivo',e.nome||' ('||replace(replace(e.serie,'série','Série'),'ano','Ano')||' - Habilis '||e.unidade||') - '||to_char(t.de,'DD/MM/YYYY')||case when t.ate<>t.de then ' a '||to_char(t.ate,'DD/MM/YYYY') else '' end||'.pdf');
end $$;
-- abrir: coordenação e supervisão da unidade (a Tesouraria nunca)
create or replace function public.at_pdf_ler(p_id bigint) returns text language plpgsql stable security definer set search_path to 'public' as $$
declare me jsonb := at_usuario(); v text;
begin
  if me is null or (me->>'so_tes')::boolean then raise exception 'sem acesso ao atestado'; end if;
  select t.pdf_id into v from at_atestados t join esc_alunos e on e.id=t.aluno where t.id=p_id and not t.cancelado and (me->>'unidade' is null or e.unidade=me->>'unidade');
  if v is null then raise exception 'este atestado não tem PDF'; end if;
  return v;
end $$;
-- só a função de borda (chave de serviço) grava o que voltou do Drive
create or replace function public.at_pdf_marcar(p_id bigint, p_file text, p_url text, p_kb int, p_por text) returns void language sql security definer set search_path to 'public' as $$
  update at_atestados set pdf_id=p_file, pdf_url=p_url, pdf_kb=p_kb, pdf_por=p_por, pdf_em=now() where id=p_id $$;
revoke all on function public.at_pdf_preparar(bigint), public.at_pdf_ler(bigint), public.at_pdf_marcar(bigint,text,text,int,text) from public, anon, authenticated;
grant execute on function public.at_pdf_preparar(bigint), public.at_pdf_ler(bigint) to authenticated;
grant execute on function public.at_pdf_marcar(bigint,text,text,int,text) to service_role;
