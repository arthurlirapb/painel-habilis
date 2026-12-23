-- v19 (23/12/2026): Atestados também no Sul (Graça na função da Laís, Lorenna na da Taciana) e Drive na conta da escola.
-- Cada uma só vê os alunos da própria unidade: as funções at_* filtram por painel_usuarios.unidade.
update public.painel_usuarios set apps=array_append(apps,'atestados'), atualizado_em=now() where login in ('lorenna','graca') and unidade='Sul' and not 'atestados'=any(apps);
update public.painel_usuarios set apps=array_append(apps,'laboratorio'), atualizado_em=now() where login='lorenna' and unidade='Sul' and not 'laboratorio'=any(apps);
-- Laboratório no Sul: só o integral. Enquanto faltam dias e corretores, a supervisão marca quem é do integral.
alter table public.esc_alunos add column if not exists integral boolean not null default false;
create or replace function public.red_dados() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := red_usuario(); ids text[];
begin
  if me is null then raise exception 'sem acesso ao app Laboratório de Redação'; end if;
  perform esc_sync();
  select coalesce(array_agg(id),'{}') into ids from esc_alunos e where serie in ('9º ano','1ª série','2ª série','3ª série') and (ativo or exists (select 1 from red_textos t where t.aluno=e.id)) and (me->>'unidade' is null or unidade=me->>'unidade');
  return jsonb_build_object('eu',me,'alunos',coalesce((select jsonb_agg(jsonb_build_object('id',id,'n',nome,'s',serie,'u',unidade,'g',grupo,'ent',entrada,'at',ativo,'int',integral) order by nome,id) from esc_alunos where id=any(ids)),'[]')) || red_pacote(ids);
end $$;
create or replace function public.red_aluno_config(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := red_usuario(); x jsonb;
begin
  if me is null or not (me->>'edita')::boolean then raise exception 'você não pode alterar os alunos do laboratório'; end if;
  for x in select * from jsonb_array_elements(p) loop
    update esc_alunos set grupo=case when x ? 'g' then nullif(x->>'g','') else grupo end, entrada=case when x ? 'ent' then nullif(x->>'ent','')::date else entrada end, integral=case when x ? 'int' then (x->>'int')::boolean else integral end
      where id=x->>'a' and (me->>'unidade' is null or unidade=me->>'unidade');
    if not found then raise exception 'aluno fora da sua unidade'; end if;
  end loop;
  return jsonb_build_object('ok',true);
end $$;
create or replace function public.as_drive_config(p_url text) returns jsonb language plpgsql security definer set search_path to 'public','extensions' as $$
declare me jsonb := public.as_usuario(); v text;
begin
  if me is null or not (me->>'admin')::boolean then raise exception 'só Arthur configura o Drive'; end if;
  select s.v into v from public.habilis_segredos s where s.k='assessoria_drive_token';
  if v is null then v := encode(extensions.gen_random_bytes(24),'hex'); insert into public.habilis_segredos(k,v) values ('assessoria_drive_token',v); end if;
  if coalesce(p_url,'')<>'' then
    if p_url !~ '^https://script\.google\.com/(a/macros/[a-z0-9.-]+|macros)/s/[A-Za-z0-9_-]+/exec$' then raise exception 'o endereço precisa começar com https://script.google.com e terminar em /exec'; end if;
    insert into public.habilis_segredos(k,v) values ('assessoria_drive_url',p_url) on conflict (k) do update set v=excluded.v, updated_at=now();
    update public.habilis_segredos set v='{}', updated_at=now() where k='assessoria_drive_info';
  end if;
  return jsonb_build_object('token',v,'ligado',exists (select 1 from public.habilis_segredos where k='assessoria_drive_url'),'info',(select s.v::jsonb from public.habilis_segredos s where s.k='assessoria_drive_info'));
end $$;
