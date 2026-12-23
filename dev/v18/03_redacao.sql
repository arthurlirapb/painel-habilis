-- ===== Laboratório de Redação =====
create or replace function public.red_usuario() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare r painel_usuarios := pn_user();
begin
  if r.id is null or not 'laboratorio' = any(r.apps) then return null; end if;
  return jsonb_build_object('login',r.login,'nome',r.nome,'unidade',r.unidade,'edita', r.papel in ('admin','aux_supervisao'), 'admin', r.papel='admin');
end $$;
-- abonos = atestados já aplicados
create or replace function public.at_abonos(p_alunos text[]) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('a',aluno,'de',de,'ate',ate,'ent',entregue,'ex',excecao)),'[]') from at_atestados where status='aplicado' and not cancelado and aluno=any(p_alunos) $$;
create or replace function public.red_pacote(p_alunos text[]) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
   'textos', coalesce((select jsonb_agg(jsonb_build_array(aluno,data,case when fez then jsonb_build_array(c1,c2,c3,c4,c5) end,corretor)) from red_textos where aluno=any(p_alunos)),'[]'),
   'pres', coalesce((select jsonb_agg(jsonb_build_array(aluno,data,presente)) from red_presencas where aluno=any(p_alunos)),'[]'),
   'ae2', coalesce((select jsonb_agg(jsonb_build_array(aluno,tri,case when fez then jsonb_build_array(c1,c2,c3,c4,c5) end)) from red_ae2 where aluno=any(p_alunos)),'[]'),
   'abonos', at_abonos(p_alunos)) $$;
create or replace function public.red_dados() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := red_usuario(); ids text[];
begin
  if me is null then raise exception 'sem acesso ao app Laboratório de Redação'; end if;
  perform esc_sync();
  select coalesce(array_agg(id),'{}') into ids from esc_alunos e where unidade='Bessa' and serie in ('9º ano','1ª série','2ª série','3ª série') and (ativo or exists (select 1 from red_textos t where t.aluno=e.id)) and (me->>'unidade' is null or unidade=me->>'unidade');
  return jsonb_build_object('eu',me,'alunos',coalesce((select jsonb_agg(jsonb_build_object('id',id,'n',nome,'s',serie,'u',unidade,'g',grupo,'ent',entrada,'at',ativo) order by nome,id) from esc_alunos where id=any(ids)),'[]')) || red_pacote(ids);
end $$;
create or replace function public.red_salvar(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := red_usuario(); x jsonb; v_al text; v_ref text; v_ant jsonb; v_t text; n int := 0; c jsonb; v_login text;
begin
  if me is null or not (me->>'edita')::boolean then raise exception 'você não pode lançar notas de Redação'; end if;
  if jsonb_typeof(p)<>'array' or jsonb_array_length(p)>400 then raise exception 'lançamento inválido'; end if;
  v_login := me->>'login';
  for x in select * from jsonb_array_elements(p) loop
    v_al := x->>'a'; v_t := x->>'t'; v_ref := x->>'ref'; c := x->'c';
    if not exists (select 1 from esc_alunos where id=v_al and (me->>'unidade' is null or unidade=me->>'unidade')) then raise exception 'aluno fora da sua unidade'; end if;
    if v_t='texto' then
      select to_jsonb(r) into v_ant from red_textos r where aluno=v_al and data=v_ref::date;
      if (x->>'limpar')::boolean then delete from red_textos where aluno=v_al and data=v_ref::date;
      else insert into red_textos(aluno,data,fez,c1,c2,c3,c4,c5,corretor,por) values (v_al,v_ref::date,(x->>'fez')::boolean,(c->>0)::int,(c->>1)::int,(c->>2)::int,(c->>3)::int,(c->>4)::int,left(x->>'cor',60),v_login)
        on conflict (aluno,data) do update set fez=excluded.fez,c1=excluded.c1,c2=excluded.c2,c3=excluded.c3,c4=excluded.c4,c5=excluded.c5,corretor=excluded.corretor,por=excluded.por,em=now(); end if;
    elsif v_t='pres' then
      select to_jsonb(r) into v_ant from red_presencas r where aluno=v_al and data=v_ref::date;
      if (x->>'limpar')::boolean then delete from red_presencas where aluno=v_al and data=v_ref::date;
      else insert into red_presencas(aluno,data,presente,por) values (v_al,v_ref::date,(x->>'v')::boolean,v_login) on conflict (aluno,data) do update set presente=excluded.presente,por=excluded.por,em=now(); end if;
    elsif v_t='ae2' then
      select to_jsonb(r) into v_ant from red_ae2 r where aluno=v_al and tri=v_ref::int;
      if (x->>'limpar')::boolean then delete from red_ae2 where aluno=v_al and tri=v_ref::int;
      else insert into red_ae2(aluno,tri,fez,c1,c2,c3,c4,c5,por) values (v_al,v_ref::int,(x->>'fez')::boolean,(c->>0)::int,(c->>1)::int,(c->>2)::int,(c->>3)::int,(c->>4)::int,v_login)
        on conflict (aluno,tri) do update set fez=excluded.fez,c1=excluded.c1,c2=excluded.c2,c3=excluded.c3,c4=excluded.c4,c5=excluded.c5,por=excluded.por,em=now(); end if;
    else raise exception 'tipo de lançamento inválido'; end if;
    insert into red_log(tipo,aluno,ref,antes,depois,por) values (v_t,v_al,v_ref,v_ant,x,v_login); n := n+1;
  end loop;
  return jsonb_build_object('ok',true,'n',n);
end $$;
create or replace function public.red_aluno_config(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := red_usuario(); x jsonb;
begin
  if me is null or not (me->>'edita')::boolean then raise exception 'você não pode alterar os alunos do laboratório'; end if;
  for x in select * from jsonb_array_elements(p) loop
    update esc_alunos set grupo=case when x ? 'g' then nullif(x->>'g','') else grupo end, entrada=case when x ? 'ent' then nullif(x->>'ent','')::date else entrada end
      where id=x->>'a' and (me->>'unidade' is null or unidade=me->>'unidade');
  end loop;
  return jsonb_build_object('ok',true);
end $$;

-- ===== Atestados =====
create or replace function public.at_usuario() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare r painel_usuarios := pn_user();
begin
  if r.id is null or not 'atestados' = any(r.apps) then return null; end if;
  return jsonb_build_object('login',r.login,'nome',r.nome,'unidade',r.unidade,'papel',r.papel,'registra', r.papel in ('admin','coordenacao','aux_supervisao'),'encaminha', r.papel in ('admin','coordenacao'),'aplica', r.papel in ('admin','aux_supervisao'),'excecao', r.login='arthur','tesouraria', r.papel in ('admin','tesouraria'),'so_tes', r.papel='tesouraria');
end $$;
create or replace function public.at_dados() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := at_usuario();
begin
  if me is null then raise exception 'sem acesso ao app Atestados'; end if;
  if (me->>'so_tes')::boolean then  -- a tesouraria vê só as provas pagas: nada de atestados nem de motivos
    return jsonb_build_object('eu',me,'alunos','[]'::jsonb,'atestados','[]'::jsonb,'nomes','{}'::jsonb,'repos',coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('n',e.nome,'s',e.serie,'u',e.unidade) order by t.data_reposicao nulls last,e.nome) from at_reposicoes t join esc_alunos e on e.id=t.aluno where not t.isento and (me->>'unidade' is null or e.unidade=me->>'unidade')),'[]'));
  end if;
  perform esc_sync();
  return jsonb_build_object('eu',me,'tes_login',(select jsonb_agg(jsonb_build_object('login',login,'nome',nome,'u',unidade,'ativo',ativo)) from painel_usuarios where papel='tesouraria'),
    'alunos',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'n',e.nome,'s',e.serie,'u',e.unidade,'dia',c.dia,'hora',c.hora,'ass',q.nome) order by e.nome) from esc_alunos e left join as_carteira c on c.aluno=e.id left join as_equipe q on q.id=c.assessor where e.ativo and (me->>'unidade' is null or e.unidade=me->>'unidade')),'[]'),
    'atestados',coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('n',e.nome,'s',e.serie,'u',e.unidade) order by t.id desc) from at_atestados t join esc_alunos e on e.id=t.aluno where not t.cancelado and (me->>'unidade' is null or e.unidade=me->>'unidade')),'[]'),
    'repos',coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('n',e.nome,'s',e.serie,'u',e.unidade) order by t.data_prova,e.nome) from at_reposicoes t join esc_alunos e on e.id=t.aluno where me->>'unidade' is null or e.unidade=me->>'unidade'),'[]'),
    'nomes',(select jsonb_object_agg(login,nome) from painel_usuarios));
end $$;
create or replace function public.at_acao(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := at_usuario(); a text := p->>'acao'; l text := me->>'login'; v_id bigint := (p->>'id')::bigint; x jsonb; t at_atestados%rowtype;
begin
  if me is null then raise exception 'sem acesso ao app Atestados'; end if;
  if v_id is not null and a not like 'rep%' then
    select t2.* into t from at_atestados t2 join esc_alunos e on e.id=t2.aluno where t2.id=v_id and not t2.cancelado and (me->>'unidade' is null or e.unidade=me->>'unidade') for update of t2;
    if t.id is null then raise exception 'atestado não encontrado'; end if;
  end if;
  if a in ('registrar','rep_salvar') and not exists (select 1 from esc_alunos where id=p->>'aluno' and (me->>'unidade' is null or unidade=me->>'unidade')) then raise exception 'aluno fora da sua unidade'; end if;
  if a='registrar' then
    if not (me->>'registra')::boolean then raise exception 'você não registra atestados'; end if;
    if (p->>'entregue')::date < (p->>'de')::date - 30 or (p->>'entregue')::date > (now() at time zone 'America/Fortaleza')::date then raise exception 'confira a data de entrega'; end if;
    insert into at_atestados(aluno,de,ate,entregue,obs,criado_por) values (p->>'aluno',(p->>'de')::date,(p->>'ate')::date,(p->>'entregue')::date,nullif(trim(p->>'obs'),''),l);
  elsif a='encaminhar' then
    if not (me->>'encaminha')::boolean then raise exception 'só a coordenação encaminha'; end if;
    update at_atestados set status='encaminhado', encaminhado_por=l, encaminhado_em=now() where status='registrado' and not cancelado and id in (select v::bigint from jsonb_array_elements_text(p->'ids') v)
      and aluno in (select id from esc_alunos where me->>'unidade' is null or unidade=me->>'unidade');
  elsif a='aplicar' then
    if not (me->>'aplica')::boolean then raise exception 'só a supervisão aplica o atestado'; end if;
    if t.status='registrado' then raise exception 'a coordenação ainda não encaminhou este atestado'; end if;
    update at_atestados set status='aplicado', aplicado_por=l, aplicado_em=now() where id=v_id;
    for x in select * from jsonb_array_elements(coalesce(p->'provas','[]')) loop
      insert into at_reposicoes(aluno,prova,tipo,disciplina,data_prova,data_reposicao,isento,valor,por) values (t.aluno,x->>'prova',x->>'tipo',x->>'disc',(x->>'data')::date,(x->>'rep')::date,true,0,l)
        on conflict (aluno,prova) do update set isento=true, valor=0, por=excluded.por, em=now();
    end loop;
  elsif a='desfazer' then
    if not (me->>'aplica')::boolean then raise exception 'só a supervisão desfaz'; end if;
    update at_atestados set status='encaminhado', aplicado_por=null, aplicado_em=null where id=v_id and status='aplicado';
  elsif a='active' then
    if not (me->>'aplica')::boolean then raise exception 'só a supervisão marca a Active'; end if;
    update at_atestados set active=(p->>'v')::boolean where id=v_id;
  elsif a='excecao' then
    if not (me->>'excecao')::boolean then raise exception 'só Arthur autoriza fora do prazo'; end if;
    update at_atestados set excecao=(p->>'v')::boolean, excecao_por=l where id=v_id;
  elsif a='cancelar' then
    if t.status='aplicado' then raise exception 'desfaça a aplicação antes de cancelar'; end if;
    if not ((me->>'encaminha')::boolean or t.criado_por=l) then raise exception 'você não pode cancelar este atestado'; end if;
    update at_atestados set cancelado=true where id=v_id;
  elsif a='rep_salvar' then
    if not (me->>'registra')::boolean then raise exception 'você não registra reposições'; end if;
    for x in select * from jsonb_array_elements(p->'provas') loop
      insert into at_reposicoes(aluno,prova,tipo,disciplina,data_prova,data_reposicao,isento,valor,por,informado_por,informado_em) values (p->>'aluno',x->>'prova',x->>'tipo',x->>'disc',(x->>'data')::date,(x->>'rep')::date,false,50,l,l,now()) on conflict (aluno,prova) do nothing;
    end loop;
  elsif a in ('rep_boleto','rep_pago') then  -- a Tesouraria gera o boleto e confirma o pagamento: só então o aluno está apto
    if not (me->>'tesouraria')::boolean then raise exception 'só a Tesouraria registra boleto e pagamento'; end if;
    if a='rep_boleto' then
      update at_reposicoes r set boleto=(p->>'v')::boolean, boleto_por=l, boleto_em=now() from esc_alunos e where e.id=r.aluno and r.id in (select v::bigint from jsonb_array_elements_text(p->'ids') v) and not r.isento and not r.pago and (me->>'unidade' is null or e.unidade=me->>'unidade');
    else
      update at_reposicoes r set pago=(p->>'v')::boolean, boleto=r.boleto or (p->>'v')::boolean, pago_por=l, pago_em=now() from esc_alunos e where e.id=r.aluno and r.id in (select v::bigint from jsonb_array_elements_text(p->'ids') v) and not r.isento and r.situacao<>'feita' and (me->>'unidade' is null or e.unidade=me->>'unidade');
    end if;
    if not found then raise exception 'reposição não encontrada'; end if;
  elsif a in ('rep_situacao','rep_excluir') then
    if not (me->>'registra')::boolean then raise exception 'você não altera reposições'; end if;
    if not exists (select 1 from at_reposicoes r join esc_alunos e on e.id=r.aluno where r.id=v_id and (me->>'unidade' is null or e.unidade=me->>'unidade')) then raise exception 'reposição não encontrada'; end if;
    if a='rep_situacao' then
      if p->>'v'='feita' and exists (select 1 from at_reposicoes where id=v_id and not isento and not pago) then raise exception 'aluno ainda não está apto: falta a Tesouraria confirmar o pagamento'; end if;
      update at_reposicoes set situacao=p->>'v', por=l, em=now() where id=v_id;
    else
      delete from at_reposicoes where id=v_id and not isento and not boleto and not pago;
      if not found then raise exception 'já há boleto ou atestado nesta reposição: fale com a Tesouraria antes de excluir'; end if;
    end if;
  else raise exception 'ação inválida'; end if;
  return at_dados();
end $$;
create or replace function public.at_acesso_tesouraria(p_login text, p_nome text, p_unidade text, p_ativo boolean default true) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb := at_usuario();
begin
  if me is null or me->>'login'<>'arthur' then raise exception 'só Arthur cria acessos'; end if;
  if p_unidade not in ('Bessa','Sul') or length(trim(p_nome)) not between 3 and 60 then raise exception 'confira o nome e a unidade'; end if;
  return pn_acesso(p_login,trim(p_nome),'Tesouraria · Habilis '||p_unidade,'tesouraria',p_unidade,array['atestados'],p_ativo);
end $$;
do $$ declare f text; begin
  foreach f in array array['red_usuario()','at_abonos(text[])','red_pacote(text[])','at_usuario()'] loop execute 'revoke all on function public.'||f||' from public, anon, authenticated'; end loop;
  foreach f in array array['red_dados()','red_salvar(jsonb)','red_aluno_config(jsonb)','at_dados()','at_acao(jsonb)','at_acesso_tesouraria(text,text,text,boolean)'] loop execute 'revoke all on function public.'||f||' from public, anon'; execute 'grant execute on function public.'||f||' to authenticated'; end loop; end $$;
