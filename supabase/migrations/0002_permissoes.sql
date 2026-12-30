-- =====================================================================
-- DOM STYLE — Correção de permissões
-- Para projetos onde o 0001_schema.sql já foi executado ANTES desta correção
-- (erro "permission denied for table ..."). Pode ser executado mais de uma vez.
-- Instalações novas não precisam: o 0001 já contém estes comandos.
-- =====================================================================
-- =====================================================================
-- Permissões (GRANT)
-- Projetos Supabase recentes NÃO concedem acesso automático às tabelas
-- novas — nem para a service_role. Tudo é concedido explicitamente aqui,
-- no mínimo necessário. O RLS continua filtrando as linhas do catálogo.
-- =====================================================================
grant usage on schema public to anon, authenticated, service_role;

-- Servidor (service_role, ignora RLS): usado só no back-end, após validação.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;

-- Chaves públicas: somente LEITURA do catálogo (linhas filtradas pelas policies abaixo).
grant select on public.store_settings, public.categories, public.products,
  public.product_variants, public.reviews to anon, authenticated;

-- Garante que as chaves públicas continuam sem escrita e sem acesso a dados sensíveis.
revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public from anon, authenticated;
revoke select on public.coupons, public.orders, public.order_items,
  public.newsletter_subscribers, public.payment_events from anon, authenticated;

notify pgrst, 'reload schema';
