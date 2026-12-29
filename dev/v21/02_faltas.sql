-- Painel v21, etapa 3 (29/12/2026): Faltas, Atestados e Aulas Extras dos professores.
-- Falta sem atestado anexado desconta; com o PDF, não. Professor não repõe aula. Aula extra vai para a premiação.
create table if not exists public.fp_ocorrencias(
  id bigint generated always as identity primary key, grupo uuid not null, tipo text not null check (tipo in ('falta','extra')),
  professor text not null references public.carga_valores(professor) on update cascade, unidade text not null check (unidade in ('Bessa','Sul')),
  data date not null check (data between '2027-01-01' and '2027-12-31'), aulas jsonb not null default '[]', ha numeric(5,1) not null check (ha > 0 and ha <= 16),
  substituido text, obs text, pdf_id text, pdf_kb int, pdf_por text, pdf_em timestamptz, cancelado boolean not null default false,
  por text not null, em timestamptz not null default now(), check (tipo = 'falta' or (substituido is not null and substituido <> professor)));
create unique index if not exists fp_falta_unica on public.fp_ocorrencias(professor, unidade, data) where tipo = 'falta' and not cancelado;
create index if not exists fp_grupo on public.fp_ocorrencias(grupo);
alter table public.fp_ocorrencias enable row level security;
revoke all on public.fp_ocorrencias from public, anon, authenticated;

create or replace function public.fp_usuario() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare r painel_usuarios := pn_user();
begin
  if r.id is null or not 'faltas' = any(r.apps) or (r.papel in ('tesouraria','aux_supervisao') and r.unidade is null) then return null; end if;
  return jsonb_build_object('login', r.login, 'unidade', r.unidade, 'papel', r.papel, 'lanca', r.login = 'arthur' or r.papel = 'aux_supervisao');
end $$;
create or replace function public.fp_dados() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me jsonb := fp_usuario(); un text := me->>'unidade'; l boolean := (me->>'lanca')::boolean;
begin
  if me is null then raise exception 'sem acesso ao app Faltas e Aulas Extras'; end if;
  return jsonb_build_object('eu', me, 'drive', exists (select 1 from habilis_segredos where k = 'assessoria_drive_url'),
    'lista', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'g', grupo, 'tipo', tipo, 'p', professor, 'u', unidade, 'd', data, 'aulas', aulas, 'ha', ha, 'sub', substituido,
        'obs', case when l then obs end, 'pdf', pdf_id is not null, 'por', por, 'em', em) order by data desc, id desc) from fp_ocorrencias where not cancelado and (un is null or unidade = un)), '[]'::jsonb));
end $$;
create or replace function public.fp_lancar(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := fp_usuario(); un text := p->>'unidade'; t text := p->>'tipo'; q text := p->>'professor'; s text := nullif(p->>'substituido',''); g uuid := gen_random_uuid(); x jsonb; n int := 0; h numeric;
begin
  if me is null or not (me->>'lanca')::boolean then raise exception 'só a Supervisão lança faltas e aulas extras'; end if;
  if un is null or un not in ('Bessa','Sul') or (me->>'unidade' is not null and me->>'unidade' <> un) then raise exception 'você só lança na sua unidade'; end if;
  if t is null or t not in ('falta','extra') then raise exception 'tipo inválido'; end if;
  if not exists (select 1 from carga_valores where professor = q) then raise exception 'escolha o professor'; end if;
  if t = 'falta' and not exists (select 1 from carga_valores where professor = q and un = any(unidades)) then raise exception 'este professor não dá aula nesta unidade'; end if;
  if t = 'extra' and (s is null or s = q or not exists (select 1 from carga_valores where professor = s)) then raise exception 'escolha o professor substituído, diferente de quem deu a aula'; end if;
  if jsonb_typeof(p->'dias') is distinct from 'array' or jsonb_array_length(p->'dias') not between 1 and 70 then raise exception 'nenhum dia com aula marcado'; end if;
  for x in select * from jsonb_array_elements(p->'dias') loop
    if jsonb_typeof(x->'aulas') is distinct from 'array' then raise exception 'aulas inválidas'; end if;
    select sum((a->>'ha')::numeric) into h from jsonb_array_elements(x->'aulas') a;
    if h is null or h <= 0 or h > 16 or exists (select 1 from jsonb_array_elements(x->'aulas') a where coalesce((a->>'ha')::numeric, 0) <= 0) then raise exception 'confira a quantidade de aulas'; end if;
    begin
      insert into fp_ocorrencias(grupo, tipo, professor, unidade, data, aulas, ha, substituido, obs, por)
      values (g, t, q, un, (x->>'data')::date, x->'aulas', h, case when t = 'extra' then s end, left(nullif(trim(p->>'obs'),''), 300), me->>'login');
    exception when unique_violation then raise exception 'já existe falta deste professor em %: exclua a anterior para lançar de novo', to_char((x->>'data')::date,'DD/MM/YYYY'); end;
    n := n + 1;
  end loop;
  insert into fin_log(login, app, unidade, alvo, acao, depois) values (me->>'login', 'faltas', un, q, t || ' lançada', jsonb_build_object('dias', n, 'grupo', g));
  return fp_dados() || jsonb_build_object('grupo', g);
end $$;
create or replace function public.fp_excluir(p_id bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := fp_usuario(); o fp_ocorrencias%rowtype;
begin
  if me is null or not (me->>'lanca')::boolean then raise exception 'só a Supervisão exclui'; end if;
  update fp_ocorrencias set cancelado = true where id = p_id and not cancelado and (me->>'unidade' is null or unidade = me->>'unidade') returning * into o;
  if o.id is null then raise exception 'lançamento não encontrado'; end if;
  insert into fin_log(login, app, unidade, alvo, acao, antes) values (me->>'login', 'faltas', o.unidade, o.professor, o.tipo || ' excluída', jsonb_build_object('data', o.data, 'ha', o.ha, 'pdf', o.pdf_id is not null));
  return fp_dados();
end $$;
-- atestado em PDF: vai para o Drive; vale para todos os dias do mesmo lançamento
create or replace function public.fp_pdf_preparar(p_grupo uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me jsonb := fp_usuario(); q text; un text; a date; b date; v text;
begin
  if me is null or not (me->>'lanca')::boolean then raise exception 'só a Supervisão anexa o atestado'; end if;
  select min(professor), min(unidade), min(data), max(data), max(pdf_id) into q, un, a, b, v from fp_ocorrencias where grupo = p_grupo and tipo = 'falta' and not cancelado;
  if q is null or (me->>'unidade' is not null and me->>'unidade' <> un) then raise exception 'falta não encontrada'; end if;
  return jsonb_build_object('turma', 'Professores - Habilis '||un, 'aluno', q, 'por', me->>'login', 'antigo', v,
    'arquivo', q||' (Professor - Habilis '||un||') - '||to_char(a,'DD/MM/YYYY')||case when b <> a then ' a '||to_char(b,'DD/MM/YYYY') else '' end||'.pdf');
end $$;
create or replace function public.fp_pdf_ler(p_grupo uuid) returns text language plpgsql stable security definer set search_path to 'public' as $$
declare me jsonb := fp_usuario(); v text;
begin
  if me is null or not (me->>'lanca')::boolean then raise exception 'sem acesso ao atestado'; end if;
  select max(pdf_id) into v from fp_ocorrencias where grupo = p_grupo and not cancelado and (me->>'unidade' is null or unidade = me->>'unidade');
  if v is null then raise exception 'esta falta não tem atestado'; end if;
  return v;
end $$;
create or replace function public.fp_pdf_marcar(p_grupo uuid, p_file text, p_kb int, p_por text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  update fp_ocorrencias set pdf_id = p_file, pdf_kb = p_kb, pdf_por = p_por, pdf_em = now() where grupo = p_grupo and tipo = 'falta' and not cancelado;
  insert into fin_log(login, app, unidade, alvo, acao) select p_por, 'faltas', min(unidade), min(professor), 'atestado anexado' from fp_ocorrencias where grupo = p_grupo having count(*) > 0;
end $$;

create or replace function public.carga_dados() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me jsonb := public.carga_usuario(); v jsonb; d jsonb; o jsonb; un text := me->>'unidade';
begin
  if me is null then raise exception 'sem acesso ao app Folha de Professores'; end if;
  if me->>'papel' = 'tesouraria' and un is null then raise exception 'Tesouraria sem unidade definida'; end if;
  select coalesce(jsonb_object_agg(professor, valor_hora), '{}'::jsonb) into v from public.carga_valores c
    where un is null or un = any(unidades) or exists (select 1 from fp_ocorrencias f where f.professor = c.professor and f.unidade = un and not f.cancelado);
  select coalesce(jsonb_agg(jsonb_build_object('p', professor, 'u', unidade, 'm', to_char(mes,'YYYY-MM'), 's', salario, 'f', fgts, 'o', origem) order by mes), '[]'::jsonb) into d
    from public.fin_prof_mes where un is null or unidade = un;
  select coalesce(jsonb_agg(jsonb_build_object('t', tipo, 'p', professor, 'u', unidade, 'd', data, 'ha', ha, 'at', pdf_id is not null) order by data), '[]'::jsonb) into o
    from public.fp_ocorrencias where not cancelado and (un is null or unidade = un);
  return jsonb_build_object('valores', v, 'pode_editar', me->>'login' = 'arthur', 'divisao', d, 'ocorr', o,
    'edita_divisao', case when me->>'login' = 'arthur' then '["Bessa","Sul"]'::jsonb when me->>'papel' = 'tesouraria' then jsonb_build_array(un) else '[]'::jsonb end);
end $$;
create or replace function public.at_acesso_tesouraria(p_login text, p_nome text, p_unidade text, p_ativo boolean default true) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := at_usuario();
begin
  if me is null or me->>'login'<>'arthur' then raise exception 'só Arthur cria acessos'; end if;
  if p_unidade not in ('Bessa','Sul') or length(trim(p_nome)) not between 3 and 60 then raise exception 'confira o nome e a unidade'; end if;
  return pn_acesso(p_login,trim(p_nome),'Tesouraria · Habilis '||p_unidade,'tesouraria',p_unidade,array['atestados','carga','funcionarios','faltas'],p_ativo);
end $$;
update public.painel_usuarios set apps = apps || array['faltas'] where login in ('arthur','diego','thiago','max','taciana','lorenna') and not 'faltas' = any(apps);
do $$ declare f text; begin
  foreach f in array array['fp_usuario()','fp_dados()','fp_lancar(jsonb)','fp_excluir(bigint)','fp_pdf_preparar(uuid)','fp_pdf_ler(uuid)','fp_pdf_marcar(uuid,text,int,text)'] loop execute 'revoke all on function public.'||f||' from public, anon, authenticated'; end loop;
  foreach f in array array['fp_dados()','fp_lancar(jsonb)','fp_excluir(bigint)','fp_pdf_preparar(uuid)','fp_pdf_ler(uuid)'] loop execute 'grant execute on function public.'||f||' to authenticated'; end loop;
  grant execute on function public.fp_pdf_marcar(uuid,text,int,text) to service_role;
end $$;
