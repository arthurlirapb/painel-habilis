-- Painel v18: Laboratório de Redação, Atestados e Assessoria (22/12/2026)
create table if not exists public.esc_alunos(
  id text primary key, unidade text not null, serie text not null, nome text not null, matricula text,
  ativo boolean not null default true, aid integer, gid text, gid_manual boolean not null default false,
  grupo text check (grupo in ('A','B','C','D','E')), entrada date, atualizado_em timestamptz not null default now());
create table if not exists public.rt_turmas(fonte text not null check (fonte in ('asf','gk')), tid text not null, ano int not null, serie text not null, unidade text not null, primary key(fonte,tid));
create table if not exists public.rt_base(k text primary key, ts timestamptz, info jsonb);
create table if not exists public.rt_notas(aid int not null, ano int not null, unidade text not null, serie text not null, did int not null, disc text not null, tri int not null,
  ae1 numeric, ae2 numeric, aq numeric, media numeric, rec numeric, primary key(aid,ano,did,tri,unidade,serie));
create table if not exists public.rt_freq(aid int not null, ano int not null, unidade text not null, serie text not null, disc text not null, tri int not null, p int, f int, j int, primary key(aid,ano,unidade,serie,disc,tri));
create table if not exists public.rt_geekie(gid text not null, ano int not null, unidade text not null, serie text not null, semana date not null, disc text not null, atrib int, fez int, resp int, acertos numeric, primary key(gid,ano,unidade,serie,semana,disc));
create table if not exists public.rt_gk_nomes(gid text primary key, nome text not null);
create index if not exists rt_geekie_grp on public.rt_geekie(ano,serie,unidade,semana);

create table if not exists public.red_textos(aluno text not null references public.esc_alunos(id), data date not null, fez boolean not null,
  c1 smallint, c2 smallint, c3 smallint, c4 smallint, c5 smallint, corretor text, por text not null, em timestamptz not null default now(), primary key(aluno,data),
  check (not fez or (c1 in (0,40,80,120,160,200) and c2 in (0,40,80,120,160,200) and c3 in (0,40,80,120,160,200) and c4 in (0,40,80,120,160,200) and c5 in (0,40,80,120,160,200))));
create table if not exists public.red_presencas(aluno text not null references public.esc_alunos(id), data date not null, presente boolean not null, por text not null, em timestamptz not null default now(), primary key(aluno,data));
create table if not exists public.red_ae2(aluno text not null references public.esc_alunos(id), tri smallint not null check (tri between 1 and 3), fez boolean not null,
  c1 smallint, c2 smallint, c3 smallint, c4 smallint, c5 smallint, por text not null, em timestamptz not null default now(), primary key(aluno,tri),
  check (not fez or (c1 in (0,40,80,120,160,200) and c2 in (0,40,80,120,160,200) and c3 in (0,40,80,120,160,200) and c4 in (0,40,80,120,160,200) and c5 in (0,40,80,120,160,200))));
create table if not exists public.red_log(id bigint generated always as identity primary key, tipo text not null, aluno text not null, ref text not null, antes jsonb, depois jsonb, por text not null, em timestamptz not null default now());

create table if not exists public.at_atestados(id bigint generated always as identity primary key, aluno text not null references public.esc_alunos(id), de date not null, ate date not null, entregue date not null,
  obs text check (length(obs)<=200), status text not null default 'registrado' check (status in ('registrado','encaminhado','aplicado')), excecao boolean not null default false, excecao_por text,
  active boolean not null default false, cancelado boolean not null default false, criado_por text not null, criado_em timestamptz not null default now(),
  encaminhado_por text, encaminhado_em timestamptz, aplicado_por text, aplicado_em timestamptz, check (ate>=de and ate-de<=120));
create table if not exists public.at_reposicoes(id bigint generated always as identity primary key, aluno text not null references public.esc_alunos(id), prova text not null, tipo text not null, disciplina text not null, data_prova date not null,
  data_reposicao date, isento boolean not null default false, valor numeric(8,2) not null default 50, informado_por text, informado_em timestamptz, boleto boolean not null default false, boleto_por text, boleto_em timestamptz, pago boolean not null default false, pago_por text, pago_em timestamptz,
  situacao text not null default 'pendente' check (situacao in ('pendente','feita','nao_fez')), por text not null, em timestamptz not null default now(), unique(aluno,prova));

create table if not exists public.as_equipe(id int generated always as identity primary key, cod text unique not null, nome text not null, unidade text not null, series text[] not null default '{}', turnos jsonb not null default '[]',
  login text unique, ativo boolean not null default true, atualizado_por text, atualizado_em timestamptz not null default now());
create table if not exists public.as_carteira(aluno text primary key references public.esc_alunos(id), assessor int references public.as_equipe(id), dia smallint check (dia between 1 and 5), hora text check (hora ~ '^\d{2}:\d{2}$'),
  compromissos jsonb not null default '[]', meta text check (length(meta)<=200), por text, em timestamptz not null default now());
create table if not exists public.as_atendimentos(id bigint generated always as identity primary key, aluno text not null references public.esc_alunos(id), assessor int references public.as_equipe(id), semana date not null, data date not null,
  presente boolean not null, semaforo text check (semaforo in ('verde','amarelo','vermelho')), anterior text, problema text, intervencao text, aluno_diz text, combinado text, encaminhamento text,
  check (length(concat(anterior,problema,intervencao,aluno_diz,combinado,encaminhamento))<=4000), por text not null, em timestamptz not null default now(), unique(aluno,semana));
create table if not exists public.as_cronogramas(id bigint generated always as identity primary key, aluno text not null references public.esc_alunos(id), semana date not null, blocos jsonb not null default '[]', frase smallint not null default 0, geekie jsonb,
  assessor_nome text not null, validado boolean not null default false, validacao jsonb, validado_por text, validado_em timestamptz, exportado_em timestamptz,
  drive_status text not null default 'nao_enviado' check (drive_status in ('nao_enviado','pendente','salvo','erro')), drive_url text, drive_erro text, por text not null, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(), unique(aluno,semana));
do $$ declare t text; begin
  foreach t in array array['esc_alunos','rt_turmas','rt_base','rt_notas','rt_freq','rt_geekie','rt_gk_nomes','red_textos','red_presencas','red_ae2','red_log','at_atestados','at_reposicoes','as_equipe','as_carteira','as_atendimentos','as_cronogramas'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon, authenticated', t);
  end loop; end $$;
