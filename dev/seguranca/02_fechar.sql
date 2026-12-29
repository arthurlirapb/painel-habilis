-- PASSO 3 · parte 2: fecha as portas antigas. Rodar SÓ depois de publicar o código novo e conferir que ele abre.
-- Quem estiver com a versão antiga aberta precisa recarregar a página.
drop policy if exists "leitura publica cripto" on public.habilis_painel_cripto;
drop policy if exists "anon select busca_ativa" on public.habilis_busca_ativa;
drop policy if exists "anon insert busca_ativa" on public.habilis_busca_ativa;
drop policy if exists "anon update busca_ativa" on public.habilis_busca_ativa;
revoke all on public.habilis_painel_cripto, public.habilis_busca_ativa, public.habilis_staging from anon, authenticated;
revoke execute on function public.painel_chave() from public, anon, authenticated;
-- o código antigo de publicação ficou no histórico do GitHub: troca por um que só o banco conhece
update public.habilis_segredos set v = encode(extensions.gen_random_bytes(32),'hex') where k = 'promo_token';
