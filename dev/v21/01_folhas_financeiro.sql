-- Painel v21 (29/12/2026) · Etapa 1 do módulo financeiro
-- Folha de Professores: Pagamento total = salário + FGTS + premiação, por professor, unidade e mês.
-- Folha de Funcionários: vale-transporte, salário com data de vigência.
-- Tesouraria: vê e edita só a própria unidade. Tudo registrado em fin_log.

create table if not exists public.fin_log(
  id bigint generated always as identity primary key, em timestamptz not null default now(),
  login text not null, app text not null, unidade text, alvo text not null, acao text not null, antes jsonb, depois jsonb);
create table if not exists public.fin_tarifas(
  desde date primary key, valor numeric(8,2) not null check (valor > 0 and valor < 100), por text, em timestamptz not null default now());
create table if not exists public.fin_prof_mes(
  professor text not null references public.carga_valores(professor) on update cascade on delete restrict,
  unidade text not null check (unidade in ('Bessa','Sul')),
  mes date not null check (extract(day from mes) = 1),
  salario numeric(12,2) not null check (salario >= 0),
  fgts numeric(12,2) check (fgts >= 0),               -- nulo = 8% do salário
  origem text not null default 'digitado' check (origem in ('digitado','arquivo')),
  por text, em timestamptz not null default now(), primary key (professor, unidade, mes));
create table if not exists public.func_salarios(
  func_id uuid not null references public.func_funcionarios(id) on delete cascade,
  desde date not null check (extract(day from desde) = 1), salario numeric(12,2) not null check (salario >= 0),
  por text, em timestamptz not null default now(), primary key (func_id, desde));
alter table public.fin_log enable row level security;
alter table public.fin_tarifas enable row level security;
alter table public.fin_prof_mes enable row level security;
alter table public.func_salarios enable row level security;
revoke all on public.fin_log, public.fin_tarifas, public.fin_prof_mes, public.func_salarios from public, anon, authenticated;

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='func_funcionarios' and column_name='vt') then
    alter table public.func_funcionarios add column vt boolean not null default false;
    update public.func_funcionarios set vt = (funcao <> 'Direção');
  end if;
end $$;
insert into public.fin_tarifas(desde, valor, por) values ('2026-01-25', 5.45, 'sistema') on conflict do nothing;
-- Max Galvão tem a janela remunerada no Sul: o cadastro só trazia o Bessa
update public.carga_valores set unidades = array['Bessa','Sul'] where professor = 'Max Galvão' and unidades = array['Bessa'];

create or replace function public.carga_dados() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me jsonb := public.carga_usuario(); v jsonb; d jsonb; un text := me->>'unidade';
begin
  if me is null then raise exception 'sem acesso ao app Folha de Professores'; end if;
  if me->>'papel' = 'tesouraria' and un is null then raise exception 'Tesouraria sem unidade definida'; end if;
  select coalesce(jsonb_object_agg(professor, valor_hora), '{}'::jsonb) into v from public.carga_valores where un is null or un = any(unidades);
  select coalesce(jsonb_agg(jsonb_build_object('p', professor, 'u', unidade, 'm', to_char(mes,'YYYY-MM'), 's', salario, 'f', fgts, 'o', origem) order by mes), '[]'::jsonb) into d
    from public.fin_prof_mes where un is null or unidade = un;
  return jsonb_build_object('valores', v, 'pode_editar', me->>'login' = 'arthur', 'divisao', d,
    'edita_divisao', case when me->>'login' = 'arthur' then '["Bessa","Sul"]'::jsonb when me->>'papel' = 'tesouraria' then jsonb_build_array(un) else '[]'::jsonb end);
end $$;

create or replace function public.fin_prof_salvar(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := public.carga_usuario(); q text := p->>'professor'; un text := p->>'unidade'; m date; s numeric; f numeric; a jsonb;
begin
  if me is null then raise exception 'sem acesso ao app Folha de Professores'; end if;
  if not (me->>'login' = 'arthur' or (me->>'papel' = 'tesouraria' and me->>'unidade' is not null and me->>'unidade' = un)) then
    raise exception 'você não pode alterar os salários desta unidade'; end if;
  if (p->>'mes') is null or p->>'mes' !~ '^20[2-9][0-9]-(0[1-9]|1[0-2])$' then raise exception 'mês inválido'; end if;
  m := ((p->>'mes') || '-01')::date;
  if un is null or not exists (select 1 from public.carga_valores where professor = q and un = any(unidades)) then raise exception 'professor sem aulas nesta unidade'; end if;
  s := round(nullif(p->>'salario','')::numeric, 2); f := round(nullif(p->>'fgts','')::numeric, 2);
  if s < 0 or f < 0 or s > 200000 or f > 200000 then raise exception 'valor inválido'; end if;
  select jsonb_build_object('salario', salario, 'fgts', fgts) into a from public.fin_prof_mes where professor = q and unidade = un and mes = m;
  if s is null then delete from public.fin_prof_mes where professor = q and unidade = un and mes = m;
  else
    insert into public.fin_prof_mes(professor, unidade, mes, salario, fgts, origem, por) values (q, un, m, s, f, 'digitado', me->>'login')
    on conflict (professor, unidade, mes) do update set salario = excluded.salario, fgts = excluded.fgts, origem = 'digitado', por = excluded.por, em = now();
  end if;
  insert into public.fin_log(login, app, unidade, alvo, acao, antes, depois) values (me->>'login', 'carga', un, q,
    'salário de ' || to_char(m,'MM/YYYY'), a, case when s is null then null else jsonb_build_object('salario', s, 'fgts', f) end);
  return public.carga_dados();
end $$;

create or replace function public.func_dados() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me jsonb := public.func_usuario(); v jsonb; un text := me->>'unidade'; tes boolean := me->>'papel' = 'tesouraria';
begin
  if me is null then raise exception 'sem acesso ao app Folha de Funcionários'; end if;
  if tes and un is null then raise exception 'Tesouraria sem unidade definida'; end if;
  -- usuário de uma unidade recebe, de quem atua nas duas, só a metade da sua unidade
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'funcao', funcao,
      'bessa', case when comp then un = 'Bessa' else bessa end, 'sul', case when comp then un = 'Sul' else sul end,
      'salario', round(salario * k, 2), 'mes_ferias', mes_ferias, 'vt', vt, 'fator', k, 'compartilhado', comp,
      'hist', (select coalesce(jsonb_agg(jsonb_build_object('desde', to_char(desde,'YYYY-MM'), 'salario', round(s.salario * k, 2)) order by desde), '[]'::jsonb) from public.func_salarios s where s.func_id = t.id)
    ) order by lower(nome)), '[]'::jsonb) into v
  from (select f.*, (un is not null and bessa and sul) comp, case when un is not null and bessa and sul then 0.5 else 1 end k
          from public.func_funcionarios f where un is null or (un = 'Bessa' and bessa) or (un = 'Sul' and sul)) t;
  return jsonb_build_object('funcionarios', v, 'pode_editar', me->>'login' = 'arthur' or tes, 'admin', me->>'login' = 'arthur',
    'tarifas', (select coalesce(jsonb_agg(jsonb_build_object('desde', desde, 'valor', valor) order by desde), '[]'::jsonb) from public.fin_tarifas));
end $$;

create or replace function public.func_salvar(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := public.func_usuario(); v_id uuid; un text := me->>'unidade'; tes boolean := me->>'papel' = 'tesouraria';
  o public.func_funcionarios%rowtype; n public.func_funcionarios%rowtype; b boolean := coalesce((p->>'bessa')::boolean,false); s boolean := coalesce((p->>'sul')::boolean,false);
  sal numeric := round(coalesce(nullif(p->>'salario','')::numeric, 0), 2); d date; atual numeric;
begin
  if me is null then raise exception 'sem acesso ao app Folha de Funcionários'; end if;
  if me->>'login' <> 'arthur' and not (tes and un is not null) then raise exception 'você não pode alterar a folha de funcionários'; end if;
  if sal < 0 or sal > 200000 then raise exception 'salário inválido'; end if;
  if tes and ((un = 'Bessa' and (s or not b)) or (un = 'Sul' and (b or not s))) then raise exception 'você só pode cadastrar funcionários da unidade %', un; end if;
  if coalesce(p->>'desde','') <> '' and p->>'desde' !~ '^20[2-9][0-9]-(0[1-9]|1[0-2])$' then raise exception 'mês inválido'; end if;
  d := (coalesce(nullif(p->>'desde',''), '2027-01') || '-01')::date;
  v_id := nullif(p->>'id','')::uuid;
  if v_id is null then
    insert into public.func_funcionarios(nome, funcao, bessa, sul, salario, mes_ferias, vt, updated_by)
    values (trim(p->>'nome'), p->>'funcao', b, s, sal, nullif(p->>'mes_ferias','')::smallint, coalesce((p->>'vt')::boolean, p->>'funcao' <> 'Direção'), me->>'login') returning * into n;
  else
    select * into o from public.func_funcionarios where id = v_id for update;
    if o.id is null then raise exception 'funcionário não encontrado'; end if;
    if tes and ((un = 'Bessa' and (o.sul or not o.bessa)) or (un = 'Sul' and (o.bessa or not o.sul))) then raise exception 'só o Arthur altera quem atua nas duas unidades ou em outra unidade'; end if;
    select x.salario into atual from public.func_salarios x where func_id = v_id and desde <= d order by desde desc limit 1;
    if sal is distinct from coalesce(atual, o.salario) then
      -- guarda o salário anterior antes da primeira mudança com data
      if d > '2027-01-01' and not exists (select 1 from public.func_salarios where func_id = v_id) then
        insert into public.func_salarios(func_id, desde, salario, por) values (v_id, '2027-01-01', o.salario, me->>'login'); end if;
      insert into public.func_salarios(func_id, desde, salario, por) values (v_id, d, sal, me->>'login')
        on conflict (func_id, desde) do update set salario = excluded.salario, por = excluded.por, em = now();
    end if;
    update public.func_funcionarios set nome = trim(p->>'nome'), funcao = p->>'funcao', bessa = b, sul = s,
      salario = coalesce((select x.salario from public.func_salarios x where func_id = v_id order by desde desc limit 1), sal),
      mes_ferias = nullif(p->>'mes_ferias','')::smallint, vt = coalesce((p->>'vt')::boolean, o.vt), updated_at = now(), updated_by = me->>'login'
    where id = v_id returning * into n;
  end if;
  insert into public.fin_log(login, app, unidade, alvo, acao, antes, depois) values (me->>'login', 'funcionarios',
    case when n.bessa and n.sul then null when n.bessa then 'Bessa' else 'Sul' end, n.nome,
    case when v_id is null then 'inclusão' else 'alteração a partir de ' || to_char(d,'MM/YYYY') end,
    case when v_id is null then null else jsonb_build_object('salario', coalesce(atual, o.salario), 'funcao', o.funcao, 'ferias', o.mes_ferias, 'vt', o.vt) end,
    jsonb_build_object('salario', sal, 'funcao', n.funcao, 'ferias', n.mes_ferias, 'vt', n.vt));
  return public.func_dados();
end $$;

create or replace function public.func_remover(p_id uuid) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := public.func_usuario(); o public.func_funcionarios%rowtype;
begin
  if me is null then raise exception 'sem acesso ao app Folha de Funcionários'; end if;
  if me->>'login' <> 'arthur' then raise exception 'só o Arthur pode remover funcionários'; end if;
  delete from public.func_funcionarios where id = p_id returning * into o;
  if o.id is not null then insert into public.fin_log(login, app, alvo, acao, antes) values ('arthur', 'funcionarios', o.nome, 'remoção', jsonb_build_object('salario', o.salario, 'funcao', o.funcao)); end if;
  return public.func_dados();
end $$;

create or replace function public.fin_tarifa_salvar(p_desde date, p_valor numeric) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := public.func_usuario();
begin
  if me is null or me->>'login' <> 'arthur' then raise exception 'só o Arthur altera a tarifa'; end if;
  if p_desde is null or p_valor is null or p_valor <= 0 or p_valor >= 100 then raise exception 'confira a data e o valor'; end if;
  insert into public.fin_tarifas(desde, valor, por) values (p_desde, round(p_valor,2), 'arthur') on conflict (desde) do update set valor = excluded.valor, por = excluded.por, em = now();
  insert into public.fin_log(login, app, alvo, acao, depois) values ('arthur', 'funcionarios', 'Tarifa de ônibus', 'a partir de ' || to_char(p_desde,'DD/MM/YYYY'), jsonb_build_object('valor', round(p_valor,2)));
  return public.func_dados();
end $$;

create or replace function public.fin_historico(p_app text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me jsonb := case p_app when 'carga' then public.carga_usuario() when 'funcionarios' then public.func_usuario() end;
begin
  if me is null or me->>'papel' = 'tesouraria' or me->>'unidade' is not null then raise exception 'sem acesso ao histórico'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (select em, login, unidade, alvo, acao, antes, depois from public.fin_log where app = p_app order by id desc limit 60) x);
end $$;

-- o botão "Criar acesso" da Tesouraria passa a liberar também as duas folhas, só da unidade
create or replace function public.at_acesso_tesouraria(p_login text, p_nome text, p_unidade text, p_ativo boolean default true) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := at_usuario();
begin
  if me is null or me->>'login'<>'arthur' then raise exception 'só Arthur cria acessos'; end if;
  if p_unidade not in ('Bessa','Sul') or length(trim(p_nome)) not between 3 and 60 then raise exception 'confira o nome e a unidade'; end if;
  return pn_acesso(p_login,trim(p_nome),'Tesouraria · Habilis '||p_unidade,'tesouraria',p_unidade,array['atestados','carga','funcionarios'],p_ativo);
end $$;

do $$ declare f text; begin
  foreach f in array array['carga_dados()','fin_prof_salvar(jsonb)','func_dados()','func_salvar(jsonb)','func_remover(uuid)','fin_tarifa_salvar(date,numeric)','fin_historico(text)','at_acesso_tesouraria(text,text,text,boolean)'] loop
    execute 'revoke all on function public.'||f||' from public, anon'; execute 'grant execute on function public.'||f||' to authenticated';
  end loop; end $$;
