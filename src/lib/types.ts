export type Category = {
  id: string
  slug: string
  name: string
  image_url: string | null
  sort: number
}

export type Variant = {
  id: string
  product_id: string
  color: string
  color_hex: string | null
  size: string
  stock: number
  sort: number
}

export type Product = {
  id: string
  slug: string
  name: string
  category_id: string | null
  description: string
  composition: string
  combo_items: string[]
  price_cents: number
  compare_at_cents: number | null
  badge: string | null
  images: string[]
  /** Foto de alguém vestindo a peça (aparece ao passar o mouse). */
  hover_image: string | null
  is_combo: boolean
  active: boolean
  featured: boolean
  sort: number
  created_at: string
}

export type ProductWithVariants = Product & {
  variants: Variant[]
  category: Pick<Category, 'slug' | 'name'> | null
}

export type Review = {
  id: string
  author: string
  size_info: string | null
  rating: number
  body: string
  image_url: string | null
}

export type StoreSettings = {
  /** null = a loja não oferece frete grátis */
  free_shipping_min_cents: number | null
  sedex_cents: number
  pac_cents: number
  pix_discount_bps: number
  pix_expiration_minutes: number
  /** Retirada na loja (grátis, sem endereço) */
  pickup_enabled: boolean
  pickup_address: string
  pickup_instructions: string
}

export type ShippingMethod = 'sedex' | 'pac' | 'retirada'
export const SHIPPING_LABEL: Record<ShippingMethod, string> = { sedex: 'SEDEX', pac: 'PAC', retirada: 'Retirada na loja' }

export type OrderStatus = 'pending' | 'paid' | 'preparing' | 'shipped' | 'delivered' | 'cancelled' | 'expired'

export type Quote = {
  lines: {
    variant_id: string
    product_id: string
    product_name: string
    product_slug: string
    image: string | null
    color: string
    size: string
    unit_price_cents: number
    quantity: number
    line_total_cents: number
  }[]
  subtotal_cents: number
  coupon_code: string | null
  coupon_error: string | null
  coupon_discount_cents: number
  pix_discount_cents: number
  shipping_method: ShippingMethod
  shipping_cents: number
  total_cents: number
  free_shipping_min_cents: number | null
}

export type BannerSlot = 'hero' | 'meio-1' | 'meio-2'

export type Banner = {
  slot: BannerSlot
  image_desktop: string | null
  image_mobile: string | null
  title: string
  subtitle: string
  button_label: string
  link: string
  active: boolean
}

/** Agrupamento da vitrine: tudo que não é calçado entra em "roupas". */
export const SHOE_CATEGORIES = ['tenis', 'chinelos']
export type ProductGroup = 'roupas' | 'calcados'
export const GROUP_LABEL: Record<ProductGroup, string> = { roupas: 'Roupas', calcados: 'Tênis & Chinelos' }

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Aguardando pagamento',
  paid: 'Pago · separar',
  preparing: 'Em separação',
  shipped: 'Enviado',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
  expired: 'Expirado',
}
