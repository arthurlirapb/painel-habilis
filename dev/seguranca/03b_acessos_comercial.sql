-- Quem usa cada CRM (Arthur, 29/12/2026): Bessa, Laís e Jucimara; Sul, Plácido, Graça, Eduarda e Berg; as duas, Arthur, Thiago, Max e Diego.
do $$ declare n int; begin
  update painel_usuarios set apps=(select array_agg(distinct a) from unnest(apps||array['crm_bessa','crm_sul']) a) where login in ('arthur','thiago','max','diego') and ativo; get diagnostics n=row_count; if n<>4 then raise exception 'esperava 4, veio %',n; end if;
  update painel_usuarios set apps=(select array_agg(distinct a) from unnest(apps||array['crm_bessa']) a) where login='lais' and ativo; get diagnostics n=row_count; if n<>1 then raise exception 'lais'; end if;
  update painel_usuarios set apps=(select array_agg(distinct a) from unnest(apps||array['crm_sul']) a) where login in ('placido','graca') and ativo; get diagnostics n=row_count; if n<>2 then raise exception 'placido/graca'; end if;
  if exists (select 1 from painel_usuarios where login in ('berg','eduarda','jucimara')) then raise exception 'login já existe'; end if;
  -- Eduarda e Jucimara são a Tesouraria: mesmos apps que o antigo botão "Criar acesso" de Atestados dava, mais o CRM
  -- a senha sorteada aqui não é mostrada: Arthur define a de cada um no CRM, em "Redefinir senha de usuário"
  perform pn_acesso('berg','Berg','Comercial · Habilis Sul','comercial','Sul',array['calendario','horarios','crm_sul'],true);
  perform pn_acesso('eduarda','Maria Eduarda Gouveia','Tesouraria · Habilis Sul','tesouraria','Sul',array['atestados','carga','funcionarios','faltas','apoio','crm_sul'],true);
  perform pn_acesso('jucimara','Jucimara Siqueira','Tesouraria · Habilis Bessa','tesouraria','Bessa',array['atestados','carga','funcionarios','faltas','apoio','crm_bessa'],true);
end $$;
-- o botão "Criar acesso" da Tesouraria saiu do app Atestados
drop function if exists public.at_acesso_tesouraria(text,text,text,boolean);
