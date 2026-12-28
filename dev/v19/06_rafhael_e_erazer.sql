-- 28/12/2026 (Arthur): acesso de Rafhael acaba em 04/01/2027, às 6h (pg_cron, 9h UTC); a tarefa se desliga sozinha.
update public.olimp_trilhas set professores='Erazer Amorim', updated_at=now(), updated_by='arthur' where id='qui' and professores='Irazer Amorim';
select cron.schedule('painel-fim-acesso-rafhael', '0 9 4-8 1 *', $c$update public.painel_usuarios set ativo=false, pode_atualizar=false, atualizado_em=now() where login='rafhael' and now() >= '2027-01-04 09:00+00'; select cron.unschedule('painel-fim-acesso-rafhael');$c$);
