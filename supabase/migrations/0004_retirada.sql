-- =====================================================================
-- DOM STYLE — Retirada na loja
-- O cliente escolhe no checkout: entrega (SEDEX/PAC) ou retirada (grátis,
-- sem endereço). Execute depois do 0003. Pode rodar de novo.
-- =====================================================================

-- Configuração da retirada (editada no /admin > Frete e Pix)
alter table public.store_settings
  add column if not exists pickup_enabled boolean not null default true,
  add column if not exists pickup_address text not null default ''
    check (length(pickup_address) <= 300),
  add column if not exists pickup_instructions text not null default ''
    check (length(pickup_instructions) <= 500);

-- Pedido com retirada não tem endereço de entrega
alter table public.orders drop constraint if exists orders_shipping_method_check;
alter table public.orders add constraint orders_shipping_method_check
  check (shipping_method in ('sedex', 'pac', 'retirada'));

alter table public.orders
  alter column cep drop not null,
  alter column street drop not null,
  alter column address_number drop not null,
  alter column district drop not null,
  alter column city drop not null,
  alter column state drop not null;

-- ...mas entrega continua exigindo o endereço completo
alter table public.orders drop constraint if exists orders_address_required;
alter table public.orders add constraint orders_address_required check (
  shipping_method = 'retirada'
  or (cep is not null and street is not null and address_number is not null
      and district is not null and city is not null and state is not null)
);

-- Cálculo do pedido: aceita 'retirada' (frete zero) se estiver ligada na loja.
-- (Mesma função do 0001; só mudam a validação do frete e o valor da retirada.)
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
  if p_shipping not in ('sedex', 'pac', 'retirada') then
    raise exception 'INVALID_SHIPPING';
  end if;

  select * into v_settings from public.store_settings where id = 1;
  if p_shipping = 'retirada' and not v_settings.pickup_enabled then
    raise exception 'PICKUP_UNAVAILABLE';
  end if;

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
    when 'retirada' then 0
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

notify pgrst, 'reload schema';
