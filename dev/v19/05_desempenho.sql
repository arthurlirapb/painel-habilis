-- v20 (28/12/2026): Esteira por unidade corrigida e papel próprio da Coordenação de Desempenho.
-- Código da prova: 2027|trimestre|tipo|unidade|turma|disciplina. A unidade é a 4ª parte (antes lia a 3ª, o tipo).
alter table public.painel_usuarios drop constraint painel_usuarios_papel_check;
alter table public.painel_usuarios add constraint painel_usuarios_papel_check
  check (papel = any (array['admin','direcao_unidade','supervisao_geral','coord_desempenho','coordenacao','aux_supervisao','assessor','tesouraria']));

create or replace function public.aval_pode(p_papel text, p_unid_user text, p_etapa text, p_unid_item text)
 returns boolean language sql immutable as $function$
  select case
    when p_papel = 'admin' then true
    when p_papel = 'supervisao_geral' then p_etapa <> 'parametrizacao'
    when p_papel = 'coord_desempenho' then p_etapa in ('elaboracao','revisao','edicao','correcao','validacao')
    when p_papel = 'aux_supervisao' then p_etapa in ('config','gabarito','digitalizacao','notas')
         and (p_unid_user is null or p_unid_user = p_unid_item)
    else false end
$function$;

create or replace function public.aval_dados()
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare me jsonb := public.aval_usuario(); v_un text;
begin
  if me is null then raise exception 'sem acesso ao app Avaliações'; end if;
  v_un := me->>'unidade';
  return jsonb_build_object('me', me, 'status', coalesce((
    select jsonb_agg(jsonb_build_object('i', s.item_id, 'e', s.etapa, 's', s.situacao, 'd', s.data, 'o', s.obs,
      'f', s.fonte, 'p', s.updated_by, 'em', s.updated_at))
    from public.aval_status s
    where v_un is null or split_part(s.item_id, '|', 4) = v_un), '[]'::jsonb));
end $function$;

create or replace function public.aval_marcar(p_item text, p_etapa text, p_situacao text, p_data date default null::date, p_obs text default null::text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare me jsonb := public.aval_usuario();
begin
  if me is null then raise exception 'sem acesso ao app Avaliações'; end if;
  if not public.aval_pode(me->>'papel', me->>'unidade', p_etapa, split_part(p_item, '|', 4)) then
    raise exception 'você não pode marcar esta etapa';
  end if;
  -- a Coordenação de Desempenho revisa só Natureza; as outras áreas são da Direção
  if me->>'papel' = 'coord_desempenho' and p_etapa = 'revisao' and split_part(p_item, '|', 6) !~ '^(Ciências|Biologia|Física|Química)' then
    raise exception 'a revisão desta área é da Direção de Desempenho';
  end if;
  if p_situacao is null or p_situacao = '' then
    delete from public.aval_status where item_id = p_item and etapa = p_etapa;
  else
    insert into public.aval_status(item_id, etapa, situacao, data, obs, fonte, updated_by)
    values (p_item, p_etapa, p_situacao, coalesce(p_data, (now() at time zone 'America/Fortaleza')::date), nullif(p_obs,''), 'painel', me->>'login')
    on conflict (item_id, etapa) do update set situacao = excluded.situacao, data = excluded.data, obs = excluded.obs,
      fonte = 'painel', updated_by = excluded.updated_by, updated_at = now();
  end if;
  return public.aval_dados();
end $function$;

-- Emilly: só os apps do plano de trabalho dela, sem os botões de atualização (rotina de Taciana e Lorenna)
update public.painel_usuarios
   set papel='coord_desempenho', pode_atualizar=false, atualizado_em=now(),
       apps=array['calendario','horarios','avaliacoes','acompanhamento','assessoria','olimpico']
 where login='emilly';
