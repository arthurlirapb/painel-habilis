-- aplicados em 23/12/2026, depois do teste com dados reais (as versões finais das funções já estão em 02_base.sql)
alter table public.painel_usuarios drop constraint painel_usuarios_papel_check, add constraint painel_usuarios_papel_check check (papel in ('admin','direcao_unidade','supervisao_geral','coordenacao','aux_supervisao','assessor','tesouraria'));
-- olimp_dados(): nega os papéis assessor e tesouraria (migração painel_v18_olimpiadas_fechada_a_assessor)
