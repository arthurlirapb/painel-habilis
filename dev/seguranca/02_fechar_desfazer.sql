-- Desfaz a parte 2 (volta a versão antiga do site a funcionar, com os riscos de antes).
grant select on public.habilis_painel_cripto to anon;
grant select, insert, update on public.habilis_busca_ativa to anon;
create policy "leitura publica cripto" on public.habilis_painel_cripto for select to anon using (true);
create policy "anon select busca_ativa" on public.habilis_busca_ativa for select to anon using (true);
create policy "anon insert busca_ativa" on public.habilis_busca_ativa for insert to anon with check (true);
create policy "anon update busca_ativa" on public.habilis_busca_ativa for update to anon using (true) with check (true);
grant execute on function public.painel_chave() to authenticated;
