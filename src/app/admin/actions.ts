'use server'

import { randomUUID } from 'node:crypto'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { isAllowedAdminEmail, requireAdmin, signupsAreDisabled } from '@/lib/auth'
import { env } from '@/lib/env'
import { parseBRLToCents, slugify } from '@/lib/format'
import { getOrderByToken, syncOrderPayment } from '@/lib/orders'
import { clientIp, rateLimit, resetRateLimit } from '@/lib/rate-limit'
import { createAuthClient, createServiceClient } from '@/lib/supabase/server'
import type { OrderStatus } from '@/lib/types'

const BUCKET = 'product-images'
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

// =====================================================================
// Autenticação
// =====================================================================
export async function loginAction(_prev: { error: string } | null, formData: FormData): Promise<{ error: string } | null> {
  const ip = await clientIp()
  const email = String(formData.get('email') ?? '').trim().toLowerCase().slice(0, 254)
  const password = String(formData.get('password') ?? '').slice(0, 200)
  const generic = { error: 'E-mail ou senha inválidos.' }

  const byIp = rateLimit(`login-ip:${ip}`, 10, 15 * 60_000)
  const byEmail = rateLimit(`login-email:${email}`, 5, 15 * 60_000)
  if (!byIp.ok || !byEmail.ok) {
    const wait = Math.ceil(Math.max(byIp.retryAfterSec, byEmail.retryAfterSec) / 60)
    return { error: `Muitas tentativas. Tente novamente em ${wait} min.` }
  }
  if (!z.email().safeParse(email).success || password.length < 6) return generic

  if (!(await signupsAreDisabled())) redirect('/admin/login?erro=cadastro-aberto')

  const supabase = await createAuthClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error || !data.user) {
    // Atraso constante dificulta ataques de força bruta/temporização
    await new Promise((r) => setTimeout(r, 400))
    return generic
  }
  if (!isAllowedAdminEmail(data.user.email)) {
    await supabase.auth.signOut()
    return generic
  }
  resetRateLimit(`login-email:${email}`)
  redirect('/admin')
}

export async function logoutAction() {
  const supabase = await createAuthClient()
  await supabase.auth.signOut()
  redirect('/admin/login')
}

// =====================================================================
// Pedidos
// =====================================================================
const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  paid: ['preparing', 'shipped'],
  preparing: ['shipped'],
  shipped: ['delivered'],
}
// Retirada na loja: não há envio; vai de pago/em separação direto para entregue (retirado).
const NEXT_STATUS_PICKUP: Partial<Record<OrderStatus, OrderStatus[]>> = {
  paid: ['preparing', 'delivered'],
  preparing: ['delivered'],
}

export async function updateOrderStatusAction(formData: FormData) {
  await requireAdmin()
  const id = z.uuid().parse(formData.get('id'))
  const to = z.enum(['preparing', 'shipped', 'delivered']).parse(formData.get('status'))
  const tracking = String(formData.get('tracking_code') ?? '').trim().slice(0, 60)
  const db = createServiceClient()

  const { data: order } = await db.from('orders').select('status, shipping_method').eq('id', id).single()
  const o = order as { status: OrderStatus; shipping_method: string } | null
  const from = o?.status
  const rules = o?.shipping_method === 'retirada' ? NEXT_STATUS_PICKUP : NEXT_STATUS
  if (!from || !rules[from]?.includes(to)) throw new Error('Transição de status inválida')
  if (to === 'shipped' && !/^[A-Za-z0-9-]{4,60}$/.test(tracking)) throw new Error('Informe um código de rastreio válido')

  const patch: Record<string, unknown> = { status: to }
  if (to === 'shipped') {
    patch.tracking_code = tracking
    patch.shipped_at = new Date().toISOString()
  }
  // Condição no status atual evita corrida entre duas abas do painel
  await db.from('orders').update(patch).eq('id', id).eq('status', from)
  revalidatePath(`/admin/pedidos/${id}`)
}

export async function cancelOrderAction(formData: FormData) {
  const user = await requireAdmin()
  const id = z.uuid().parse(formData.get('id'))
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 300)
  if (formData.get('confirm') !== 'sim') throw new Error('Confirme o cancelamento')
  await createServiceClient().rpc('release_order', {
    p_order_id: id,
    p_status: 'cancelled',
    p_note: `Cancelado por ${user.email} em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}${reason ? `: ${reason}` : ''}. Estorno do Pix (se pago) deve ser feito no Mercado Pago.`,
  })
  revalidatePath(`/admin/pedidos/${id}`)
}

export async function addOrderNoteAction(formData: FormData) {
  const user = await requireAdmin()
  const id = z.uuid().parse(formData.get('id'))
  const note = String(formData.get('note') ?? '').trim().slice(0, 500)
  if (!note) return
  const db = createServiceClient()
  const { data } = await db.from('orders').select('admin_notes').eq('id', id).single()
  const notes = String((data as { admin_notes?: string } | null)?.admin_notes ?? '')
  const stamp = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  await db
    .from('orders')
    .update({ admin_notes: `${notes}${notes ? '\n' : ''}[${stamp} · ${user.email}] ${note}`.slice(-4000) })
    .eq('id', id)
  revalidatePath(`/admin/pedidos/${id}`)
}

export async function syncOrderAction(formData: FormData) {
  await requireAdmin()
  const id = z.uuid().parse(formData.get('id'))
  const { data } = await createServiceClient().from('orders').select('public_token').eq('id', id).single()
  const token = (data as { public_token?: string } | null)?.public_token
  const order = token ? await getOrderByToken(token) : null
  if (order) await syncOrderPayment(order, { force: true })
  revalidatePath(`/admin/pedidos/${id}`)
}

// =====================================================================
// Fotos (upload validado pelo conteúdo do arquivo, não pela extensão)
// =====================================================================
function detectImage(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' }
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png', mime: 'image/png' }
  if (buf.length > 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return { ext: 'webp', mime: 'image/webp' }
  return null
}

function storagePathFromUrl(url: string): string | null {
  const prefix = `${env().SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`
  return url.startsWith(prefix) ? decodeURIComponent(url.slice(prefix.length)) : null
}

type Upload = { buf: Buffer; ext: string; mime: string }

async function readUpload(f: File): Promise<Upload | string> {
  if (f.size > MAX_IMAGE_BYTES) return `A foto "${f.name.slice(0, 40)}" passa de 5 MB.`
  const buf = Buffer.from(await f.arrayBuffer())
  const type = detectImage(buf)
  if (!type) return `"${f.name.slice(0, 40)}" não é uma foto JPG, PNG ou WEBP.`
  return { buf, ...type }
}

function fileField(formData: FormData, name: string): File | null {
  const f = formData.get(name)
  return f instanceof File && f.size > 0 ? f : null
}

async function uploadTo(db: ReturnType<typeof createServiceClient>, folder: string, u: Upload): Promise<string | null> {
  const path = `${folder}/${randomUUID()}.${u.ext}`
  const { error } = await db.storage.from(BUCKET).upload(path, u.buf, { contentType: u.mime, upsert: false, cacheControl: '31536000' })
  if (error) return null
  return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

// =====================================================================
// Produtos
// =====================================================================
const variantSchema = z.object({
  color: z.string().trim().min(1, 'Dê um nome para cada cor.').max(40),
  color_hex: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  size: z.string().trim().min(1, 'Há um tamanho sem nome.').max(12),
  stock: z.number().int().min(0).max(100000),
})

const productSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, 'O nome precisa ter pelo menos 2 letras.').max(120),
  slug: z.string().trim().max(120),
  category_id: z.uuid().nullable(),
  price_cents: z.number().int().min(100).max(10_000_000),
  compare_at_cents: z.number().int().nullable(),
  badge: z.string().trim().max(30).nullable(),
  description: z.string().trim().max(4000),
  composition: z.string().trim().max(2000),
  combo_items: z.array(z.string().trim().min(1).max(120)).max(10),
  is_combo: z.boolean(),
  active: z.boolean(),
  featured: z.boolean(),
  sort: z.number().int().min(-10000).max(10000),
})

export type SaveProductState = { error?: string; ok?: boolean } | null

function badgeFrom(kind: string, custom: string, price: number, compare: number | null): string | null | { error: string } {
  if (kind === 'NOVO' || kind === 'COMBO') return kind
  if (kind === 'PROMO') {
    if (compare == null) return { error: 'Para mostrar “Promoção”, preencha o preço antigo (o que aparece riscado).' }
    return `${Math.round((1 - price / compare) * 100)}% OFF`
  }
  if (kind === 'custom') return custom.trim().toUpperCase().slice(0, 30) || null
  return null
}

export async function saveProductAction(_prev: SaveProductState, formData: FormData): Promise<SaveProductState> {
  await requireAdmin()
  const db = createServiceClient()

  const price = parseBRLToCents(String(formData.get('price') ?? ''))
  const compareRaw = String(formData.get('compare_at') ?? '').trim()
  const compare = compareRaw ? parseBRLToCents(compareRaw) : null
  if (price == null) return { error: 'Preço inválido. Escreva assim: 179,90' }
  if (compareRaw && compare == null) return { error: 'Preço antigo inválido. Escreva assim: 219,90' }
  if (compare != null && compare <= price) return { error: 'O preço antigo precisa ser maior que o preço de venda.' }

  const badge = badgeFrom(String(formData.get('badge_kind') ?? ''), String(formData.get('badge_custom') ?? ''), price, compare)
  if (badge && typeof badge === 'object') return badge

  const idRaw = String(formData.get('id') ?? '')
  const name = String(formData.get('name') ?? '')
  const parsed = productSchema.safeParse({
    id: idRaw || undefined,
    name,
    slug: slugify(String(formData.get('slug') ?? '') || name),
    category_id: String(formData.get('category_id') ?? '') || null,
    price_cents: price,
    compare_at_cents: compare,
    badge,
    description: String(formData.get('description') ?? ''),
    composition: String(formData.get('composition') ?? ''),
    combo_items: String(formData.get('combo_items') ?? '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean),
    is_combo: formData.get('is_combo') === 'on',
    active: formData.get('active') === 'on',
    featured: formData.get('featured') === 'on',
    sort: Number.parseInt(String(formData.get('sort') ?? '0'), 10) || 0,
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Confira os dados do produto.' }
  const p = parsed.data
  if (!p.category_id) return { error: 'Escolha a categoria do produto.' }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)) return { error: 'Endereço da página inválido (opções avançadas).' }

  let variants: z.infer<typeof variantSchema>[]
  try {
    variants = z.array(variantSchema).min(1, 'Adicione pelo menos um tamanho.').max(100).parse(JSON.parse(String(formData.get('variants') ?? '[]')))
  } catch (e) {
    return { error: e instanceof z.ZodError ? (e.issues[0]?.message ?? 'Confira os tamanhos.') : 'Confira os tamanhos.' }
  }
  const key = (v: { color: string; size: string }) => `${v.color.trim().toLowerCase()}|${v.size.trim().toLowerCase()}`
  if (new Set(variants.map(key)).size !== variants.length) return { error: 'Há um tamanho repetido na mesma cor.' }

  // Estado atual: só aceita manter fotos que já pertencem a este produto.
  let currentImages: string[] = []
  let currentHover: string | null = null
  let existing: { id: string; color: string; size: string }[] = []
  if (p.id) {
    const { data: cur } = await db.from('products').select('images, hover_image, variants:product_variants(id, color, size)').eq('id', p.id).single()
    if (!cur) return { error: 'Produto não encontrado.' }
    const c = cur as unknown as { images: string[]; hover_image: string | null; variants: { id: string; color: string; size: string }[] }
    currentImages = c.images ?? []
    currentHover = c.hover_image
    existing = c.variants
  }
  const owned = new Set([...currentImages, ...(currentHover ? [currentHover] : [])])
  const keepOne = (name: string) => {
    const v = String(formData.get(name) ?? '')
    return owned.has(v) ? v : null
  }
  let extraKeep: string[]
  try {
    extraKeep = z.array(z.string()).max(10).parse(JSON.parse(String(formData.get('extra_keep') ?? '[]'))).filter((u) => owned.has(u))
  } catch {
    return { error: 'Lista de fotos inválida.' }
  }

  const mainFile = fileField(formData, 'main_file')
  const hoverFile = fileField(formData, 'hover_file')
  const extraFiles = formData.getAll('extra_files').filter((f): f is File => f instanceof File && f.size > 0)
  const mainKeep = mainFile ? null : keepOne('main_keep')
  const hoverKeep = hoverFile ? null : keepOne('hover_keep')
  if (!mainFile && !mainKeep) return { error: 'Coloque a foto da peça (etapa 1).' }
  if (extraKeep.length + extraFiles.length > 8) return { error: 'No máximo 8 fotos extras.' }

  const pending: { slot: 'main' | 'hover' | 'extra'; up: Upload }[] = []
  for (const [slot, f] of [['main', mainFile], ['hover', hoverFile], ...extraFiles.map((x) => ['extra', x] as const)] as const) {
    if (!f) continue
    const r = await readUpload(f)
    if (typeof r === 'string') return { error: r }
    pending.push({ slot, up: r })
  }

  const row = {
    name: p.name,
    slug: p.slug,
    category_id: p.category_id,
    price_cents: p.price_cents,
    compare_at_cents: p.compare_at_cents,
    badge: p.badge,
    description: p.description,
    composition: p.composition,
    combo_items: p.combo_items,
    is_combo: p.is_combo,
    active: p.active,
    featured: p.featured,
    sort: p.sort,
  }

  let productId = p.id
  if (productId) {
    const { error } = await db.from('products').update(row).eq('id', productId)
    if (error) return { error: error.code === '23505' ? 'Já existe um produto com este nome. Mude o nome ou o endereço da página.' : 'Não foi possível salvar o produto.' }
  } else {
    const { data, error } = await db.from('products').insert(row).select('id').single()
    if (error || !data) return { error: error?.code === '23505' ? 'Já existe um produto com este nome. Mude o nome ou o endereço da página.' : 'Não foi possível criar o produto.' }
    productId = (data as { id: string }).id
  }

  let main = mainKeep
  let hover = hoverKeep
  const extras = [...extraKeep]
  for (const { slot, up } of pending) {
    const url = await uploadTo(db, productId, up)
    if (!url) return { error: 'Falha ao enviar uma das fotos. Tente de novo.' }
    if (slot === 'main') main = url
    else if (slot === 'hover') hover = url
    else extras.push(url)
  }
  const images = [main!, ...extras.filter((u) => u !== main && u !== hover)]
  await db.from('products').update({ images, hover_image: hover }).eq('id', productId)

  // Apaga do storage as fotos que saíram do produto
  const now = new Set([...images, ...(hover ? [hover] : [])])
  const removed = [...owned].filter((u) => !now.has(u)).map(storagePathFromUrl).filter((x): x is string => !!x)
  if (removed.length) await db.storage.from(BUCKET).remove(removed)

  // Tamanhos: casa pela cor + tamanho (mantém o mesmo registro e o histórico dos pedidos)
  const byKey = new Map(existing.map((v) => [key(v), v.id]))
  const wanted = new Set(variants.map(key))
  const toDelete = existing.filter((v) => !wanted.has(key(v))).map((v) => v.id)
  if (toDelete.length) await db.from('product_variants').delete().in('id', toDelete)
  for (const [i, v] of variants.entries()) {
    const data = { product_id: productId, color: v.color, color_hex: v.color_hex ?? null, size: v.size, stock: v.stock, sort: i + 1 }
    const id = byKey.get(key(v))
    const { error } = id
      ? await db.from('product_variants').update(data).eq('id', id).eq('product_id', productId)
      : await db.from('product_variants').insert(data)
    if (error) return { error: `Não foi possível salvar o tamanho ${v.size} (${v.color}).` }
  }

  revalidatePath('/admin/produtos')
  revalidatePath(`/admin/produtos/${productId}`)
  revalidatePath('/', 'layout')
  // Recarrega a página com os dados salvos (URLs das fotos novas).
  redirect(`/admin/produtos/${productId}?${p.id ? 'salvo' : 'criado'}=1`)
}

export async function toggleProductAction(formData: FormData) {
  await requireAdmin()
  const id = z.uuid().parse(formData.get('id'))
  const field = z.enum(['active', 'featured']).parse(formData.get('field'))
  const value = formData.get('value') === 'true'
  await createServiceClient().from('products').update({ [field]: value }).eq('id', id)
  revalidatePath('/admin/produtos')
  revalidatePath('/', 'layout')
}

export async function deleteProductAction(formData: FormData) {
  await requireAdmin()
  const id = z.uuid().parse(formData.get('id'))
  if (formData.get('confirm') !== 'sim') throw new Error('Confirme a exclusão')
  const db = createServiceClient()
  const { data } = await db.from('products').select('images, hover_image').eq('id', id).single()
  const d = data as { images?: string[]; hover_image?: string | null } | null
  const paths = [...(d?.images ?? []), ...(d?.hover_image ? [d.hover_image] : [])].map(storagePathFromUrl).filter((x): x is string => !!x)
  // Pedidos antigos mantêm nome/preço/foto copiados em order_items.
  const { error } = await db.from('products').delete().eq('id', id)
  if (error) throw new Error('Falha ao excluir')
  if (paths.length) await db.storage.from(BUCKET).remove(paths)
  revalidatePath('/admin/produtos')
  revalidatePath('/', 'layout')
  redirect('/admin/produtos?excluido=1')
}

// =====================================================================
// Banners da página inicial
// =====================================================================
export type BannerState = { error?: string; ok?: boolean } | null

const bannerSchema = z.object({
  slot: z.enum(['hero', 'meio-1', 'meio-2']),
  title: z.string().trim().max(80, 'Título: no máximo 80 letras.'),
  subtitle: z.string().trim().max(160, 'Texto: no máximo 160 letras.'),
  button_label: z.string().trim().max(30, 'Botão: no máximo 30 letras.'),
  // Só páginas do próprio site (nunca links externos).
  link: z
    .string()
    .trim()
    .max(200)
    .regex(/^\/[A-Za-z0-9/_?=&%.,-]*$/, 'Escolha para onde o banner leva.'),
  active: z.boolean(),
})

export async function saveBannerAction(_prev: BannerState, formData: FormData): Promise<BannerState> {
  await requireAdmin()
  const parsed = bannerSchema.safeParse({
    slot: formData.get('slot'),
    title: String(formData.get('title') ?? ''),
    subtitle: String(formData.get('subtitle') ?? ''),
    button_label: String(formData.get('button_label') ?? ''),
    link: String(formData.get('link') ?? ''),
    active: formData.get('active') === 'on',
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Confira os dados do banner.' }
  const b = parsed.data
  const db = createServiceClient()

  const { data: cur } = await db.from('banners').select('image_desktop, image_mobile').eq('slot', b.slot).maybeSingle()
  const current = (cur ?? { image_desktop: null, image_mobile: null }) as { image_desktop: string | null; image_mobile: string | null }

  const next = { ...current }
  for (const field of ['image_desktop', 'image_mobile'] as const) {
    const f = fileField(formData, `${field}_file`)
    if (f) {
      const up = await readUpload(f)
      if (typeof up === 'string') return { error: up }
      const url = await uploadTo(db, `banners/${b.slot}`, up)
      if (!url) return { error: 'Falha ao enviar a imagem. Tente de novo.' }
      next[field] = url
    } else if (formData.get(`${field}_remove`) === 'sim') {
      next[field] = null
    }
  }
  if (!next.image_desktop) return { error: 'Coloque a imagem do banner.' }

  const { error } = await db.from('banners').upsert({ ...b, ...next }, { onConflict: 'slot' })
  if (error) return { error: error.code === 'PGRST205' || error.code === '42P01' ? 'Rode o arquivo 0003_vitrine.sql no Supabase primeiro.' : 'Não foi possível salvar o banner.' }

  const old = (['image_desktop', 'image_mobile'] as const)
    .filter((k) => current[k] && current[k] !== next[k])
    .map((k) => storagePathFromUrl(current[k]!))
    .filter((x): x is string => !!x)
  if (old.length) await db.storage.from(BUCKET).remove(old)

  revalidatePath('/admin/banners')
  revalidatePath('/')
  return { ok: true }
}

// =====================================================================
// Avaliações
// =====================================================================
export async function createReviewAction(formData: FormData) {
  await requireAdmin()
  const data = z
    .object({
      product_id: z.uuid().nullable(),
      author: z.string().trim().min(1).max(60),
      size_info: z.string().trim().max(80).nullable(),
      rating: z.coerce.number().int().min(1).max(5),
      body: z.string().trim().min(1).max(1000),
    })
    .parse({
      product_id: String(formData.get('product_id') ?? '') || null,
      author: formData.get('author'),
      size_info: String(formData.get('size_info') ?? '').trim() || null,
      rating: formData.get('rating'),
      body: formData.get('body'),
    })
  await createServiceClient().from('reviews').insert({ ...data, approved: true })
  revalidatePath('/admin/avaliacoes')
}

export async function toggleReviewAction(formData: FormData) {
  await requireAdmin()
  const id = z.uuid().parse(formData.get('id'))
  await createServiceClient().from('reviews').update({ approved: formData.get('value') === 'true' }).eq('id', id)
  revalidatePath('/admin/avaliacoes')
}

export async function deleteReviewAction(formData: FormData) {
  await requireAdmin()
  const id = z.uuid().parse(formData.get('id'))
  await createServiceClient().from('reviews').delete().eq('id', id)
  revalidatePath('/admin/avaliacoes')
}

// =====================================================================
// Configurações
// =====================================================================
export type SettingsState = { error?: string; ok?: boolean } | null

export async function saveSettingsAction(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  await requireAdmin()
  const sedex = parseBRLToCents(String(formData.get('sedex') ?? ''))
  const pac = parseBRLToCents(String(formData.get('pac') ?? ''))
  const exp = Number.parseInt(String(formData.get('pix_expiration_minutes') ?? ''), 10)
  if (sedex == null || pac == null) return { error: 'Valor do frete inválido. Escreva assim: 19,90' }
  if (!Number.isInteger(exp) || exp < 5 || exp > 1440) return { error: 'O prazo do Pix deve ficar entre 5 e 1440 minutos.' }
  const tidy = (v: FormDataEntryValue | null, max: number) =>
    String(v ?? '')
      .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
      .trim()
      .slice(0, max)
  const pickupEnabled = formData.get('pickup_enabled') === 'on'
  const pickupAddress = tidy(formData.get('pickup_address'), 300)
  const pickupInstructions = tidy(formData.get('pickup_instructions'), 500)
  const { error } = await createServiceClient()
    .from('store_settings')
    .update({
      sedex_cents: sedex,
      pac_cents: pac,
      pix_expiration_minutes: exp,
      pickup_enabled: pickupEnabled,
      pickup_address: pickupAddress,
      pickup_instructions: pickupInstructions,
    })
    .eq('id', 1)
  if (error) return { error: error.code === 'PGRST204' || error.code === '42703' ? 'Rode o arquivo 0004_retirada.sql no Supabase primeiro.' : 'Não foi possível salvar.' }
  revalidatePath('/checkout')
  revalidatePath('/admin/configuracoes')
  return { ok: true }
}
