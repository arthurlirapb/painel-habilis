-- Encerra o acesso antigo aos CRMs. Rodar depois que a equipe entrar pelo Painel. Não apaga nenhum dado dos CRMs.
do $$ declare t text; begin
  foreach t in array array['alunos','leads','turmas','reneg'] loop
    execute format('drop policy if exists crm_%s_auth on public.%I', t, 'crm_'||case t when 'alunos' then 'alunos_2026' when 'turmas' then 'turmas_2027' when 'reneg' then 'renegociacao' else t end);
    execute format('drop policy if exists crm_bessa_%s_auth on public.%I', t, 'crm_bessa_'||case t when 'alunos' then 'alunos_2026' when 'turmas' then 'turmas_2027' when 'reneg' then 'renegociacao' else t end);
  end loop;
end $$;
drop policy if exists crm_config_unidade on public.crm_config;
drop policy if exists crm_paginas_leitura_publica on public.crm_paginas;
create or replace function public.crm_indicadores() returns jsonb language sql stable security definer set search_path = public as $$
  select case when pn_crm('sul') or pn_crm('bessa') then jsonb_build_object('gerado_em', now(), 'sul', public.crm_indicadores_unidade('sul'), 'bessa', public.crm_indicadores_unidade('bessa')) end;
$$;
-- contas antigas (@habilissul.crm e @habilisbessa.crm): bloqueadas, não apagadas
update auth.users set banned_until = '2999-01-01' where email like '%@habilissul.crm' or email like '%@habilisbessa.crm';
delete from auth.sessions where user_id in (select id from auth.users where email like '%@habilissul.crm' or email like '%@habilisbessa.crm');
revoke all on function public.crm_admin_redefinir_senha(text,text), public.crm_admin_listar_usuarios() from public, anon, authenticated;
