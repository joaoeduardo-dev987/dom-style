import 'server-only'
import { createPublicClient } from '@/lib/supabase/server'
import { normalizeText } from '@/lib/format'
import { SHOE_CATEGORIES, type Banner, type BannerSlot, type Category, type ProductGroup, type ProductWithVariants, type Review, type StoreSettings } from '@/lib/types'

const PRODUCT_SELECT =
  'id, slug, name, category_id, description, composition, combo_items, price_cents, compare_at_cents, badge, images, hover_image, is_combo, active, featured, sort, created_at, ' +
  'variants:product_variants(id, product_id, color, color_hex, size, stock, sort), category:categories(slug, name)'

const DEFAULT_SETTINGS: StoreSettings = {
  free_shipping_min_cents: null,
  sedex_cents: 1990,
  pac_cents: 1290,
  pix_discount_bps: 0,
  pix_expiration_minutes: 30,
  // Sem o 0004_retirada.sql no banco, a retirada não é oferecida.
  pickup_enabled: false,
  pickup_address: '',
  pickup_instructions: '',
}

/**
 * Erro de leitura do catálogo. Em desenvolvimento explica a causa provável;
 * em produção a mensagem continua genérica (o detalhe vai só para o log do servidor).
 */
function catalogError(what: string, error: { code?: string; message: string }): Error {
  console.error(`[catalog] ${what}:`, error.code, error.message)
  if (process.env.NODE_ENV !== 'production') {
    if (error.code === 'PGRST205' || error.code === '42P01')
      return new Error(
        `Falha ao carregar ${what}: as tabelas não existem no Supabase. Execute supabase/migrations/0001_schema.sql e depois supabase/seed.sql no SQL Editor do projeto configurado em SUPABASE_URL.`,
      )
    if (error.code === '42703')
      return new Error(`Falha ao carregar ${what}: falta uma coluna nova. Execute supabase/migrations/0003_vitrine.sql no SQL Editor do Supabase.`)
    if (error.code === '42501')
      return new Error(`Falha ao carregar ${what}: permissão negada. Rode novamente o 0001_schema.sql completo (ele cria as permissões e o RLS).`)
    return new Error(`Falha ao carregar ${what}: ${error.code ?? ''} ${error.message}`.trim())
  }
  return new Error(`Falha ao carregar ${what}`)
}

function sortVariants(p: ProductWithVariants): ProductWithVariants {
  p.variants = [...(p.variants ?? [])].sort((a, b) => a.sort - b.sort)
  return p
}

const SETTINGS_BASE = 'free_shipping_min_cents, sedex_cents, pac_cents, pix_discount_bps, pix_expiration_minutes'

export async function getSettings(): Promise<StoreSettings> {
  const db = createPublicClient()
  const { data, error } = await db.from('store_settings').select(`${SETTINGS_BASE}, pickup_enabled, pickup_address, pickup_instructions`).eq('id', 1).maybeSingle()
  if (!error) return (data as StoreSettings | null) ?? DEFAULT_SETTINGS
  // Banco ainda sem o 0004_retirada.sql: usa os valores reais de frete, sem retirada.
  if (error.code === '42703') {
    const old = await db.from('store_settings').select(SETTINGS_BASE).eq('id', 1).maybeSingle()
    if (!old.error && old.data) return { ...DEFAULT_SETTINGS, ...(old.data as Partial<StoreSettings>), pickup_enabled: false }
  }
  console.error('[catalog] settings:', error.code, error.message)
  return DEFAULT_SETTINGS
}

export async function getCategories(): Promise<Category[]> {
  const { data, error } = await createPublicClient()
    .from('categories')
    .select('id, slug, name, image_url, sort')
    .order('sort')
  if (error) throw catalogError('categorias', error)
  return (data ?? []) as Category[]
}

export async function getAllProducts(): Promise<ProductWithVariants[]> {
  const { data, error } = await createPublicClient()
    .from('products')
    .select(PRODUCT_SELECT)
    .order('sort')
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) throw catalogError('produtos', error)
  return ((data ?? []) as unknown as ProductWithVariants[]).map(sortVariants)
}

export async function getFeaturedProducts(limit = 8): Promise<ProductWithVariants[]> {
  const { data, error } = await createPublicClient()
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('featured', true)
    .order('sort')
    .limit(limit)
  if (error) throw catalogError('destaques', error)
  return ((data ?? []) as unknown as ProductWithVariants[]).map(sortVariants)
}

export async function getProductBySlug(slug: string): Promise<ProductWithVariants | null> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return null
  const { data, error } = await createPublicClient()
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw catalogError('produto', error)
  return data ? sortVariants(data as unknown as ProductWithVariants) : null
}

export async function getReviews(productId: string): Promise<Review[]> {
  const { data, error } = await createPublicClient()
    .from('reviews')
    .select('id, author, size_info, rating, body, image_url')
    .or(`product_id.eq.${productId},product_id.is.null`)
    .order('created_at', { ascending: false })
    .limit(12)
  if (error) return []
  return (data ?? []) as Review[]
}

export function totalStock(p: ProductWithVariants): number {
  return p.variants.reduce((s, v) => s + v.stock, 0)
}

// ---------------------------------------------------------------------
// Banners da página inicial
// ---------------------------------------------------------------------
const DEFAULT_BANNERS: Record<BannerSlot, Banner> = {
  hero: { slot: 'hero', image_desktop: '/images/home/hero.png', image_mobile: '/images/home/hero-mobile.png', title: 'Estilo de rua com presença', subtitle: 'Camisetas, polos, conjuntos, tênis e looks completos.', button_label: 'Ver novidades', link: '/loja', active: true },
  'meio-1': { slot: 'meio-1', image_desktop: '/images/home/banner-polos.png', image_mobile: null, title: 'Polos & Conjuntos', subtitle: 'Peças para todos os dias.', button_label: 'Ver roupas', link: '/loja?grupo=roupas', active: true },
  'meio-2': { slot: 'meio-2', image_desktop: '/images/home/banner-combos.png', image_mobile: null, title: 'Looks completos', subtitle: 'O look inteiro, pronto para sair.', button_label: 'Ver looks', link: '/loja?categoria=combos', active: true },
}

/** Banners ativos por espaço. Espaço desativado no admin = null (não aparece). */
export async function getBanners(): Promise<Record<BannerSlot, Banner | null>> {
  const { data, error } = await createPublicClient()
    .from('banners')
    .select('slot, image_desktop, image_mobile, title, subtitle, button_label, link, active')
  if (error) {
    console.error('[catalog] banners:', error.code, error.message)
    return DEFAULT_BANNERS
  }
  const rows = (data ?? []) as Banner[]
  const out = { hero: null, 'meio-1': null, 'meio-2': null } as Record<BannerSlot, Banner | null>
  for (const b of rows) if (b.slot in out && b.image_desktop) out[b.slot] = b
  return out
}

// ---------------------------------------------------------------------
// Agrupamento (Roupas / Tênis & Chinelos) e listagem (/loja)
// ---------------------------------------------------------------------
export function groupOf(p: ProductWithVariants): ProductGroup {
  return p.category && SHOE_CATEGORIES.includes(p.category.slug) ? 'calcados' : 'roupas'
}

export type ListFilters = {
  categoria: string
  grupo: ProductGroup | ''
  q: string
  limite: number
}

const PAGE = 12

export function parseFilters(sp: Record<string, string | string[] | undefined>): ListFilters {
  const one = (k: string) => {
    const v = sp[k]
    return (Array.isArray(v) ? v[0] : v) ?? ''
  }
  const categoria = one('categoria')
  const grupo = one('grupo')
  const limite = Number.parseInt(one('limite'), 10)
  return {
    categoria: /^[a-z0-9-]{1,60}$/.test(categoria) ? categoria : '',
    grupo: grupo === 'roupas' || grupo === 'calcados' ? grupo : '',
    q: one('q').slice(0, 60),
    limite: Number.isFinite(limite) ? Math.min(Math.max(PAGE, Math.ceil(limite / PAGE) * PAGE), 240) : PAGE,
  }
}

export function applyFilters(all: ProductWithVariants[], f: ListFilters) {
  const q = normalizeText(f.q)
  return all.filter((p) => {
    if (f.categoria && p.category?.slug !== f.categoria) return false
    if (f.grupo && groupOf(p) !== f.grupo) return false
    if (q && !normalizeText(`${p.name} ${p.category?.name ?? ''} ${p.description}`).includes(q)) return false
    return true
  })
}

/** Destaques primeiro, depois a ordem definida no admin; esgotados sempre no fim. */
export function sortProducts(list: ProductWithVariants[]) {
  return [...list].sort(
    (a, b) => Number(totalStock(b) > 0) - Number(totalStock(a) > 0) || Number(b.featured) - Number(a.featured) || a.sort - b.sort,
  )
}
