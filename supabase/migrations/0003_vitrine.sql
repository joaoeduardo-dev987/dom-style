-- =====================================================================
-- DOM STYLE — Vitrine: foto "vestindo", banners editáveis e fim das promoções
-- Execute depois do 0001 (e do 0002, se for o seu caso). Pode rodar de novo.
-- =====================================================================

-- Foto de alguém usando a peça (aparece ao passar o mouse na vitrine)
alter table public.products
  add column if not exists hover_image text
  check (hover_image is null or length(hover_image) <= 500);

-- Frete grátis desligado = null (sem valor mínimo). Desconto Pix = 0.
alter table public.store_settings alter column free_shipping_min_cents drop not null;
alter table public.store_settings alter column free_shipping_min_cents drop default;
update public.store_settings set free_shipping_min_cents = null, pix_discount_bps = 0 where id = 1;

-- Cupons desativados (a loja não oferece mais cupons)
update public.coupons set active = false where active;

-- ---------------------------------------------------------------------
-- Banners (3 espaços fixos na página inicial, editados no /admin)
-- ---------------------------------------------------------------------
create table if not exists public.banners (
  slot text primary key check (slot in ('hero', 'meio-1', 'meio-2')),
  image_desktop text check (image_desktop is null or length(image_desktop) <= 500),
  image_mobile text check (image_mobile is null or length(image_mobile) <= 500),
  title text not null default '' check (length(title) <= 80),
  subtitle text not null default '' check (length(subtitle) <= 160),
  button_label text not null default '' check (length(button_label) <= 30),
  -- Só links internos do site (evita redirecionar clientes para fora)
  link text not null default '/loja' check (link ~ '^/[A-Za-z0-9/_?=&%.,-]*$' and length(link) <= 200),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

drop trigger if exists banners_updated_at on public.banners;
create trigger banners_updated_at before update on public.banners
  for each row execute function public.tg_set_updated_at();

alter table public.banners enable row level security;

grant select, insert, update, delete on public.banners to service_role;
grant select on public.banners to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.banners from anon, authenticated;

drop policy if exists "vitrine: banners ativos" on public.banners;
create policy "vitrine: banners ativos" on public.banners
  for select to anon, authenticated using (active);

insert into public.banners (slot, image_desktop, image_mobile, title, subtitle, button_label, link) values
  ('hero',   '/images/home/hero.png',          '/images/home/hero-mobile.png', 'Estilo de rua com presença',
   'Camisetas, polos, conjuntos, tênis e looks completos.', 'Ver novidades', '/loja'),
  ('meio-1', '/images/home/banner-polos.png',  null, 'Polos & Conjuntos',
   'Peças para todos os dias.', 'Ver roupas', '/loja?grupo=roupas'),
  ('meio-2', '/images/home/banner-combos.png', null, 'Looks completos',
   'O look inteiro, pronto para sair.', 'Ver looks', '/loja?categoria=combos')
on conflict (slot) do nothing;

notify pgrst, 'reload schema';
