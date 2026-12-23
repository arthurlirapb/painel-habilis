-- v19 (23/12/2026): o favorito novo só lê e grava depois que a troca de ano for liberada.
-- Liberar no dia da troca: insert into habilis_segredos(k,v) values('ano_liberado','2027') on conflict (k) do update set v=excluded.v;
create or replace function public.habilis_ano_liberado() returns int language sql stable security definer set search_path to 'public' as $$
  select greatest(painel_ano(), coalesce((select v::int from habilis_segredos where k='ano_liberado'), 0)) $$;
revoke all on function public.habilis_ano_liberado() from public;
grant execute on function public.habilis_ano_liberado() to anon, authenticated;
