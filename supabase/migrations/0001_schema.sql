-- =====================================================================
-- DOM STYLE — Schema principal
-- Execute este arquivo inteiro no Supabase: Dashboard > SQL Editor.
-- Depois execute supabase/seed.sql para popular o catálogo inicial.
--
-- Modelo de segurança:
--   * RLS habilitado em TODAS as tabelas.
--   * anon/authenticated só podem LER o catálogo ativo (produtos, categorias,
--     variações, avaliações aprovadas e configurações públicas da loja).
--   * Pedidos, cupons, newsletter e eventos de pagamento NÃO são acessíveis
--     pela chave pública. Toda escrita acontece no servidor (service_role),
--     depois de validação e, no /admin, depois de verificar o login.
--   * Preço, frete, cupom, desconto Pix e baixa de estoque são calculados
--     aqui dentro, numa única transação (o navegador nunca define valores).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Utilitário: updated_at automático
-- ---------------------------------------------------------------------
create or replace function public.tg_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Configurações da loja (linha única)
-- ---------------------------------------------------------------------
create table if not exists public.store_settings (
  id smallint primary key default 1 check (id = 1),
  free_shipping_min_cents integer not null default 34900 check (free_shipping_min_cents >= 0),
  sedex_cents integer not null default 1990 check (sedex_cents >= 0),
  pac_cents integer not null default 1290 check (pac_cents >= 0),
  pix_discount_bps integer not null default 500 check (pix_discount_bps between 0 and 3000),
  pix_expiration_minutes integer not null default 30 check (pix_expiration_minutes between 5 and 1440),
  updated_at timestamptz not null default now()
);
insert into public.store_settings (id) values (1) on conflict (id) do nothing;

drop trigger if exists store_settings_updated_at on public.store_settings;
create trigger store_settings_updated_at before update on public.store_settings
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name text not null check (length(name) between 1 and 60),
  image_url text check (image_url is null or length(image_url) <= 500),
  sort integer not null default 0,
  active boolean not null default true
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 120),
  name text not null check (length(name) between 1 and 120),
  category_id uuid references public.categories(id) on delete set null,
  description text not null default '' check (length(description) <= 4000),
  composition text not null default '' check (length(composition) <= 2000),
  combo_items text[] not null default '{}' check (cardinality(combo_items) <= 10),
  price_cents integer not null check (price_cents between 100 and 10000000),
  compare_at_cents integer check (compare_at_cents is null or compare_at_cents > price_cents),
  badge text check (badge is null or length(badge) <= 30),
  images text[] not null default '{}' check (cardinality(images) <= 10),
  is_combo boolean not null default false,
  active boolean not null default true,
  featured boolean not null default false,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_active_sort_idx on public.products (active, sort);

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products
  for each row execute function public.tg_set_updated_at();

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  color text not null default 'Único' check (length(color) between 1 and 40),
  color_hex text check (color_hex is null or color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  size text not null check (length(size) between 1 and 12),
  stock integer not null default 0 check (stock >= 0),
  sort integer not null default 0,
  unique (product_id, color, size)
);
create index if not exists product_variants_product_idx on public.product_variants (product_id);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade,
  author text not null check (length(author) between 1 and 60),
  size_info text check (size_info is null or length(size_info) <= 80),
  rating smallint not null check (rating between 1 and 5),
  body text not null check (length(body) between 1 and 1000),
  image_url text check (image_url is null or length(image_url) <= 500),
  approved boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists reviews_product_idx on public.reviews (product_id);

-- ---------------------------------------------------------------------
-- Cupons
-- ---------------------------------------------------------------------
create table if not exists public.coupons (
  code text primary key check (code ~ '^[A-Z0-9_-]{3,30}$'),
  kind text not null check (kind in ('percent', 'fixed')),
  value integer not null check (value > 0),
  min_subtotal_cents integer not null default 0 check (min_subtotal_cents >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  first_purchase_only boolean not null default false,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (kind <> 'percent' or value <= 90)
);

-- ---------------------------------------------------------------------
-- Pedidos
-- ---------------------------------------------------------------------
do $$ begin
  create type public.order_status as enum
    ('pending', 'paid', 'preparing', 'shipped', 'delivered', 'cancelled', 'expired');
exception when duplicate_object then null; end $$;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  -- Token aleatório (>= 256 bits) usado na URL pública do pedido. Nunca o id.
  public_token text not null unique check (length(public_token) >= 40),
  status public.order_status not null default 'pending',

  customer_name text not null check (length(customer_name) between 3 and 120),
  email text not null check (length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text not null check (phone ~ '^[0-9]{10,11}$'),
  cpf text not null check (cpf ~ '^[0-9]{11}$'),

  cep text not null check (cep ~ '^[0-9]{8}$'),
  street text not null check (length(street) between 2 and 200),
  address_number text not null check (length(address_number) between 1 and 20),
  complement text not null default '' check (length(complement) <= 100),
  district text not null check (length(district) between 2 and 100),
  city text not null check (length(city) between 2 and 100),
  state text not null check (state ~ '^[A-Z]{2}$'),

  shipping_method text not null check (shipping_method in ('sedex', 'pac')),
  subtotal_cents integer not null check (subtotal_cents > 0),
  coupon_code text,
  coupon_discount_cents integer not null default 0 check (coupon_discount_cents >= 0),
  pix_discount_cents integer not null default 0 check (pix_discount_cents >= 0),
  shipping_cents integer not null default 0 check (shipping_cents >= 0),
  total_cents integer not null check (total_cents > 0),

  payment_method text not null default 'pix' check (payment_method in ('pix')),
  payment_provider text not null check (payment_provider in ('mercadopago', 'mock')),
  payment_id text unique,
  pix_qr_code text,
  pix_qr_base64 text,
  pix_ticket_url text,
  pix_expires_at timestamptz,

  paid_at timestamptz,
  shipped_at timestamptz,
  cancelled_at timestamptz,
  tracking_code text check (tracking_code is null or length(tracking_code) <= 60),
  admin_notes text not null default '' check (length(admin_notes) <= 4000),
  stock_released boolean not null default false,
  last_payment_check_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_cpf_idx on public.orders (cpf);
create index if not exists orders_email_idx on public.orders (email);

drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at before update on public.orders
  for each row execute function public.tg_set_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  product_slug text not null,
  image text,
  color text not null,
  size text not null,
  unit_price_cents integer not null check (unit_price_cents > 0),
  quantity integer not null check (quantity between 1 and 20),
  line_total_cents integer not null check (line_total_cents > 0)
);
create index if not exists order_items_order_idx on public.order_items (order_id);

-- ---------------------------------------------------------------------
-- Newsletter e auditoria de pagamentos
-- ---------------------------------------------------------------------
create table if not exists public.newsletter_subscribers (
  email text primary key check (length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now()
);

create table if not exists public.payment_events (
  id bigint generated always as identity primary key,
  provider text not null,
  event_type text,
  resource_id text,
  signature_valid boolean not null,
  payload jsonb,
  received_at timestamptz not null default now()
);
create index if not exists payment_events_resource_idx on public.payment_events (resource_id);

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.store_settings          enable row level security;
alter table public.categories              enable row level security;
alter table public.products                enable row level security;
alter table public.product_variants        enable row level security;
alter table public.reviews                 enable row level security;
alter table public.coupons                 enable row level security;
alter table public.orders                  enable row level security;
alter table public.order_items             enable row level security;
alter table public.newsletter_subscribers  enable row level security;
alter table public.payment_events          enable row level security;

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

-- Defesa em profundidade: nenhuma escrita direta pelas chaves públicas,
-- mesmo que alguém crie uma policy por engano no futuro.
revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public from anon, authenticated;
-- Tabelas sensíveis: nem leitura (além de não haver policy).
revoke select on public.coupons, public.orders, public.order_items,
  public.newsletter_subscribers, public.payment_events from anon, authenticated;

drop policy if exists "catalogo: categorias ativas" on public.categories;
create policy "catalogo: categorias ativas" on public.categories
  for select to anon, authenticated using (active);

drop policy if exists "catalogo: produtos ativos" on public.products;
create policy "catalogo: produtos ativos" on public.products
  for select to anon, authenticated using (active);

drop policy if exists "catalogo: variacoes de produtos ativos" on public.product_variants;
create policy "catalogo: variacoes de produtos ativos" on public.product_variants
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.active));

drop policy if exists "catalogo: avaliacoes aprovadas" on public.reviews;
create policy "catalogo: avaliacoes aprovadas" on public.reviews
  for select to anon, authenticated using (approved);

drop policy if exists "loja: configuracoes publicas" on public.store_settings;
create policy "loja: configuracoes publicas" on public.store_settings
  for select to anon, authenticated using (true);

-- =====================================================================
-- Regras de negócio (executadas somente pelo servidor com service_role)
-- =====================================================================

-- Calcula o pedido a partir do banco. p_items: [{"variant_id": uuid, "quantity": int}]
-- p_lock = true trava as linhas de estoque/cupom (uso dentro de create_order).
create or replace function public.compute_order(
  p_items jsonb,
  p_shipping text,
  p_coupon text,
  p_cpf text,
  p_lock boolean
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_settings public.store_settings%rowtype;
  v_lines jsonb;
  v_req jsonb;
  v_requested integer;
  v_found integer;
  v_subtotal integer;
  v_coupon public.coupons%rowtype;
  v_coupon_code text := nullif(upper(btrim(coalesce(p_coupon, ''))), '');
  v_coupon_error text;
  v_coupon_discount integer := 0;
  v_merch integer;
  v_pix integer;
  v_shipping integer;
  v_bad record;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'INVALID_ITEMS';
  end if;
  if jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'INVALID_ITEMS';
  end if;
  if p_shipping not in ('sedex', 'pac') then
    raise exception 'INVALID_SHIPPING';
  end if;

  select * into v_settings from public.store_settings where id = 1;

  -- Agrega quantidades por variação (evita truque de repetir a mesma linha)
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) <> 'object'
       or coalesce(e->>'variant_id', '') !~ '^[0-9a-fA-F-]{36}$'
       or coalesce(e->>'quantity', '') !~ '^[0-9]{1,2}$'
  ) then
    raise exception 'INVALID_ITEMS';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('variant_id', s.variant_id, 'quantity', s.quantity)), '[]'::jsonb)
    into v_req
    from (
      select (e->>'variant_id')::uuid as variant_id, sum((e->>'quantity')::integer)::integer as quantity
      from jsonb_array_elements(p_items) e
      group by 1
    ) s;

  if exists (select 1 from jsonb_to_recordset(v_req) as r(variant_id uuid, quantity integer)
             where r.quantity < 1 or r.quantity > 10) then
    raise exception 'INVALID_QUANTITY';
  end if;
  v_requested := jsonb_array_length(v_req);
  if v_requested > 20 then
    raise exception 'INVALID_ITEMS';
  end if;

  if p_lock then
    -- Ordem determinística evita deadlock entre pedidos concorrentes
    perform 1 from public.product_variants v
      where v.id in (select r.variant_id from jsonb_to_recordset(v_req) as r(variant_id uuid, quantity integer))
      order by v.id
      for update;
  end if;

  select count(*) into v_found
    from jsonb_to_recordset(v_req) as r(variant_id uuid, quantity integer)
    join public.product_variants v on v.id = r.variant_id
    join public.products p on p.id = v.product_id and p.active;
  if v_found <> v_requested then
    raise exception 'ITEM_UNAVAILABLE';
  end if;

  select r.variant_id, v.stock, r.quantity into v_bad
    from jsonb_to_recordset(v_req) as r(variant_id uuid, quantity integer)
    join public.product_variants v on v.id = r.variant_id
    where v.stock < r.quantity
    limit 1;
  if found then
    raise exception 'OUT_OF_STOCK:%', v_bad.variant_id;
  end if;

  select
    coalesce(jsonb_agg(jsonb_build_object(
      'variant_id', v.id,
      'product_id', p.id,
      'product_name', p.name,
      'product_slug', p.slug,
      'image', p.images[1],
      'color', v.color,
      'size', v.size,
      'unit_price_cents', p.price_cents,
      'quantity', r.quantity,
      'line_total_cents', p.price_cents * r.quantity
    ) order by p.name, v.sort), '[]'::jsonb),
    coalesce(sum(p.price_cents * r.quantity), 0)
  into v_lines, v_subtotal
  from jsonb_to_recordset(v_req) as r(variant_id uuid, quantity integer)
  join public.product_variants v on v.id = r.variant_id
  join public.products p on p.id = v.product_id;

  -- Cupom
  if v_coupon_code is not null then
    if p_lock then
      select * into v_coupon from public.coupons where code = v_coupon_code for update;
    else
      select * into v_coupon from public.coupons where code = v_coupon_code;
    end if;

    if not found or not v_coupon.active then
      v_coupon_error := 'Cupom inválido.';
    elsif v_coupon.expires_at is not null and v_coupon.expires_at < now() then
      v_coupon_error := 'Cupom expirado.';
    elsif v_coupon.max_uses is not null and v_coupon.uses >= v_coupon.max_uses then
      v_coupon_error := 'Cupom esgotado.';
    elsif v_subtotal < v_coupon.min_subtotal_cents then
      v_coupon_error := 'Valor mínimo para este cupom: R$ ' ||
        replace(to_char(v_coupon.min_subtotal_cents / 100.0, 'FM9999990.00'), '.', ',');
    elsif v_coupon.first_purchase_only and p_cpf is not null and exists (
      select 1 from public.orders o
      where o.cpf = p_cpf and o.status in ('paid', 'preparing', 'shipped', 'delivered')
    ) then
      v_coupon_error := 'Cupom válido apenas na primeira compra.';
    end if;

    if v_coupon_error is null then
      if v_coupon.kind = 'percent' then
        v_coupon_discount := round(v_subtotal * v_coupon.value / 100.0)::integer;
      else
        v_coupon_discount := v_coupon.value;
      end if;
      -- Nunca zera o pedido: mantém ao menos R$ 1,00 em produtos
      v_coupon_discount := greatest(0, least(v_coupon_discount, v_subtotal - 100));
    elsif p_lock then
      raise exception 'COUPON_INVALID:%', v_coupon_error;
    end if;
  end if;

  v_merch := v_subtotal - v_coupon_discount;
  v_pix := round(v_merch * v_settings.pix_discount_bps / 10000.0)::integer;
  v_shipping := case p_shipping
    when 'sedex' then v_settings.sedex_cents
    else case when v_merch >= v_settings.free_shipping_min_cents then 0 else v_settings.pac_cents end
  end;

  return jsonb_build_object(
    'lines', v_lines,
    'subtotal_cents', v_subtotal,
    'coupon_code', case when v_coupon_error is null then v_coupon_code end,
    'coupon_error', v_coupon_error,
    'coupon_discount_cents', v_coupon_discount,
    'pix_discount_cents', v_pix,
    'shipping_method', p_shipping,
    'shipping_cents', v_shipping,
    'total_cents', v_merch - v_pix + v_shipping,
    'free_shipping_min_cents', v_settings.free_shipping_min_cents,
    'pix_expiration_minutes', v_settings.pix_expiration_minutes
  );
end;
$$;

-- Cria o pedido de forma atômica: recalcula, trava, baixa estoque, usa cupom.
create or replace function public.create_order(
  p_customer jsonb,
  p_items jsonb,
  p_shipping text,
  p_coupon text,
  p_token text,
  p_provider text
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_calc jsonb;
  v_order public.orders%rowtype;
  v_line jsonb;
begin
  v_calc := public.compute_order(p_items, p_shipping, p_coupon, p_customer->>'cpf', true);

  insert into public.orders (
    public_token, customer_name, email, phone, cpf,
    cep, street, address_number, complement, district, city, state,
    shipping_method, subtotal_cents, coupon_code, coupon_discount_cents,
    pix_discount_cents, shipping_cents, total_cents, payment_provider, pix_expires_at
  ) values (
    p_token,
    p_customer->>'name', lower(p_customer->>'email'), p_customer->>'phone', p_customer->>'cpf',
    p_customer->>'cep', p_customer->>'street', p_customer->>'number',
    coalesce(p_customer->>'complement', ''), p_customer->>'district',
    p_customer->>'city', upper(p_customer->>'state'),
    p_shipping,
    (v_calc->>'subtotal_cents')::integer,
    v_calc->>'coupon_code',
    (v_calc->>'coupon_discount_cents')::integer,
    (v_calc->>'pix_discount_cents')::integer,
    (v_calc->>'shipping_cents')::integer,
    (v_calc->>'total_cents')::integer,
    p_provider,
    now() + make_interval(mins => (v_calc->>'pix_expiration_minutes')::integer)
  ) returning * into v_order;

  for v_line in select * from jsonb_array_elements(v_calc->'lines') loop
    insert into public.order_items (
      order_id, product_id, variant_id, product_name, product_slug, image,
      color, size, unit_price_cents, quantity, line_total_cents
    ) values (
      v_order.id,
      (v_line->>'product_id')::uuid,
      (v_line->>'variant_id')::uuid,
      v_line->>'product_name',
      v_line->>'product_slug',
      v_line->>'image',
      v_line->>'color',
      v_line->>'size',
      (v_line->>'unit_price_cents')::integer,
      (v_line->>'quantity')::integer,
      (v_line->>'line_total_cents')::integer
    );

    update public.product_variants
      set stock = stock - (v_line->>'quantity')::integer
      where id = (v_line->>'variant_id')::uuid;
  end loop;

  if v_calc->>'coupon_code' is not null then
    update public.coupons set uses = uses + 1 where code = v_calc->>'coupon_code';
  end if;

  return jsonb_build_object(
    'order_id', v_order.id,
    'number', v_order.number,
    'total_cents', v_order.total_cents,
    'pix_expires_at', v_order.pix_expires_at
  );
end;
$$;

-- Cancela/expira um pedido e devolve o estoque (idempotente).
create or replace function public.release_order(
  p_order_id uuid,
  p_status public.order_status,
  p_note text default null
) returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  if p_status not in ('cancelled', 'expired') then
    raise exception 'INVALID_STATUS';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    return false;
  end if;

  if p_status = 'expired' and v_order.status <> 'pending' then
    return false;
  end if;
  if p_status = 'cancelled' and v_order.status not in ('pending', 'paid', 'preparing') then
    return false;
  end if;

  if not v_order.stock_released then
    update public.product_variants v
      set stock = v.stock + i.quantity
      from public.order_items i
      where i.order_id = v_order.id and i.variant_id = v.id;

    if v_order.coupon_code is not null then
      update public.coupons set uses = greatest(uses - 1, 0) where code = v_order.coupon_code;
    end if;
  end if;

  update public.orders set
    status = p_status,
    cancelled_at = now(),
    stock_released = true,
    admin_notes = case
      when p_note is null or p_note = '' then admin_notes
      else left(admin_notes || case when admin_notes = '' then '' else E'\n' end || p_note, 4000)
    end
  where id = v_order.id;

  return true;
end;
$$;

-- Confirma pagamento. Só aceita se o id do pagamento e o valor baterem.
create or replace function public.mark_order_paid(
  p_order_id uuid,
  p_payment_id text,
  p_amount_cents integer
) returns text
language plpgsql
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_order.payment_id is distinct from p_payment_id then
    return 'payment_mismatch';
  end if;
  if p_amount_cents <> v_order.total_cents then
    update public.orders set admin_notes = left(admin_notes || E'\nALERTA: valor pago (' ||
      p_amount_cents || ') diferente do total (' || v_order.total_cents || ').', 4000)
      where id = v_order.id;
    return 'amount_mismatch';
  end if;
  if v_order.status in ('paid', 'preparing', 'shipped', 'delivered') then
    return 'already_paid';
  end if;

  if v_order.status in ('cancelled', 'expired') then
    -- Pagamento chegou depois do cancelamento: reserva o estoque de novo
    -- (sem deixar negativo) e sinaliza para conferência manual.
    if v_order.stock_released then
      update public.product_variants v
        set stock = greatest(v.stock - i.quantity, 0)
        from public.order_items i
        where i.order_id = v_order.id and i.variant_id = v.id;
    end if;
    update public.orders set
      status = 'paid', paid_at = now(), stock_released = false, cancelled_at = null,
      admin_notes = left(admin_notes || E'\nATENÇÃO: pagamento confirmado após '
        || v_order.status::text || '. Confira o estoque antes de enviar.', 4000)
      where id = v_order.id;
    return 'paid_late';
  end if;

  update public.orders set status = 'paid', paid_at = now() where id = v_order.id;
  return 'paid';
end;
$$;

-- Funções de negócio: somente service_role (servidor) pode executar.
revoke all on function public.compute_order(jsonb, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.create_order(jsonb, jsonb, text, text, text, text) from public, anon, authenticated;
revoke all on function public.release_order(uuid, public.order_status, text) from public, anon, authenticated;
revoke all on function public.mark_order_paid(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.tg_set_updated_at() from public, anon, authenticated;
grant execute on function public.compute_order(jsonb, text, text, text, boolean) to service_role;
grant execute on function public.create_order(jsonb, jsonb, text, text, text, text) to service_role;
grant execute on function public.release_order(uuid, public.order_status, text) to service_role;
grant execute on function public.mark_order_paid(uuid, text, integer) to service_role;

-- Funções criadas no futuro também não ficam expostas por padrão.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- =====================================================================
-- Storage: bucket público (somente leitura) para fotos de produtos.
-- Upload só pelo servidor (service_role) após login no /admin.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;


-- Atualiza o cache da API (PostgREST) para enxergar as tabelas novas imediatamente
notify pgrst, 'reload schema';
