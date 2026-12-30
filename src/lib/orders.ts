import 'server-only'
import { randomBytes } from 'node:crypto'
import { createServiceClient } from '@/lib/supabase/server'
import { pixProvider, providerByName } from '@/lib/payments'
import type { ProviderPayment } from '@/lib/payments/types'
import type { OrderStatus, Quote, ShippingMethod } from '@/lib/types'
import { orderTokenSchema } from '@/lib/validation'

export type PublicOrder = {
  id: string
  number: number
  public_token: string
  status: OrderStatus
  customer_name: string
  email: string
  city: string | null
  state: string | null
  shipping_method: ShippingMethod
  subtotal_cents: number
  coupon_code: string | null
  coupon_discount_cents: number
  pix_discount_cents: number
  shipping_cents: number
  total_cents: number
  payment_provider: string
  payment_id: string | null
  pix_qr_code: string | null
  pix_expires_at: string | null
  paid_at: string | null
  tracking_code: string | null
  last_payment_check_at: string | null
  created_at: string
  items: {
    product_name: string
    product_slug: string
    image: string | null
    color: string
    size: string
    unit_price_cents: number
    quantity: number
    line_total_cents: number
  }[]
}

const ORDER_PUBLIC_SELECT =
  'id, number, public_token, status, customer_name, email, city, state, shipping_method, subtotal_cents, coupon_code, coupon_discount_cents, pix_discount_cents, shipping_cents, total_cents, payment_provider, payment_id, pix_qr_code, pix_expires_at, paid_at, tracking_code, last_payment_check_at, created_at, ' +
  'items:order_items(product_name, product_slug, image, color, size, unit_price_cents, quantity, line_total_cents)'

export const ORDER_ERRORS: Record<string, string> = {
  OUT_OF_STOCK: 'Um item da sua sacola acabou de esgotar. Revise a sacola e tente novamente.',
  ITEM_UNAVAILABLE: 'Um item da sua sacola não está mais disponível. Revise a sacola.',
  INVALID_QUANTITY: 'Quantidade inválida (máximo de 10 unidades por item).',
  INVALID_ITEMS: 'Sacola inválida. Revise os itens.',
  INVALID_SHIPPING: 'Selecione uma opção de frete.',
  PICKUP_UNAVAILABLE: 'A retirada na loja não está disponível no momento. Escolha a entrega.',
}

/** Converte erros levantados pelas funções SQL em mensagens amigáveis. */
export function mapDbError(message: string | undefined): { message: string; variantId?: string } {
  const m = message ?? ''
  const coupon = /COUPON_INVALID:(.+)/.exec(m)
  if (coupon) return { message: coupon[1]!.trim().slice(0, 120) }
  const stock = /OUT_OF_STOCK:([0-9a-f-]{36})/.exec(m)
  if (stock) return { message: ORDER_ERRORS.OUT_OF_STOCK!, variantId: stock[1] }
  for (const key of Object.keys(ORDER_ERRORS)) if (m.includes(key)) return { message: ORDER_ERRORS[key]! }
  return { message: 'Não foi possível processar seu pedido agora. Tente novamente em instantes.' }
}

export async function quoteOrder(
  items: { variantId: string; quantity: number }[],
  shipping: ShippingMethod,
  coupon: string,
): Promise<{ ok: true; quote: Quote } | { ok: false; message: string; variantId?: string }> {
  const { data, error } = await createServiceClient().rpc('compute_order', {
    p_items: items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
    p_shipping: shipping,
    p_coupon: coupon || null,
    p_cpf: null,
    p_lock: false,
  })
  if (error) return { ok: false, ...mapDbError(error.message) }
  return { ok: true, quote: data as Quote }
}

export type CustomerData = {
  name: string
  email: string
  phone: string
  cpf: string
  /** Vazios (null) quando o cliente escolhe retirada na loja. */
  cep: string | null
  street: string | null
  number: string | null
  complement: string
  district: string | null
  city: string | null
  state: string | null
}

/**
 * Cria o pedido (transação no banco) e a cobrança Pix.
 * Se o Pix falhar, o pedido é cancelado e o estoque devolvido.
 */
export async function placeOrder(input: {
  customer: CustomerData
  items: { variantId: string; quantity: number }[]
  shipping: ShippingMethod
  coupon: string
}): Promise<{ ok: true; token: string } | { ok: false; message: string; variantId?: string }> {
  const db = createServiceClient()
  const provider = pixProvider()
  const token = randomBytes(32).toString('base64url')

  const { data, error } = await db.rpc('create_order', {
    p_customer: input.customer,
    p_items: input.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
    p_shipping: input.shipping,
    p_coupon: input.coupon || null,
    p_token: token,
    p_provider: provider.name,
  })
  if (error) {
    if (!/OUT_OF_STOCK|COUPON_INVALID|ITEM_UNAVAILABLE|INVALID_/.test(error.message)) {
      console.error('[orders] create_order', error.code, error.message)
    }
    return { ok: false, ...mapDbError(error.message) }
  }

  const created = data as { order_id: string; number: number; total_cents: number; pix_expires_at: string }

  try {
    const charge = await provider.createPix({
      orderId: created.order_id,
      amountCents: created.total_cents,
      description: `Pedido #${created.number} - Dom Style`,
      expiresAt: new Date(created.pix_expires_at),
      payer: { name: input.customer.name, email: input.customer.email, cpf: input.customer.cpf },
    })
    const { error: upErr } = await db
      .from('orders')
      .update({
        payment_id: charge.paymentId,
        pix_qr_code: charge.qrCode,
        pix_ticket_url: charge.ticketUrl,
      })
      .eq('id', created.order_id)
      .is('payment_id', null)
    if (upErr) throw new Error(`Falha ao salvar Pix: ${upErr.message}`)
  } catch (e) {
    console.error('[orders] createPix', created.order_id, e instanceof Error ? e.message : e)
    await db.rpc('release_order', {
      p_order_id: created.order_id,
      p_status: 'cancelled',
      p_note: 'Cancelado automaticamente: falha ao gerar a cobrança Pix.',
    })
    return { ok: false, message: 'Não conseguimos gerar o Pix agora. Nenhum valor foi cobrado. Tente novamente.' }
  }

  return { ok: true, token }
}

export async function getOrderByToken(token: string): Promise<PublicOrder | null> {
  if (!orderTokenSchema.safeParse(token).success) return null
  const { data, error } = await createServiceClient()
    .from('orders')
    .select(ORDER_PUBLIC_SELECT)
    .eq('public_token', token)
    .maybeSingle()
  if (error) throw new Error('Falha ao carregar pedido')
  return (data as unknown as PublicOrder | null) ?? null
}

/**
 * Aplica o estado de um pagamento do provedor ao pedido. Sempre usa dados
 * obtidos DIRETAMENTE da API do provedor (nunca o corpo do webhook).
 */
export async function applyProviderPayment(orderId: string, payment: ProviderPayment): Promise<OrderStatus | null> {
  const db = createServiceClient()
  if (payment.externalReference && payment.externalReference !== orderId) {
    console.error('[orders] external_reference divergente', orderId)
    return null
  }
  if (payment.status === 'approved') {
    const { data, error } = await db.rpc('mark_order_paid', {
      p_order_id: orderId,
      p_payment_id: payment.id,
      p_amount_cents: payment.amountCents,
    })
    if (error) throw new Error(`mark_order_paid: ${error.message}`)
    if (data === 'amount_mismatch' || data === 'payment_mismatch') {
      console.error('[orders] pagamento rejeitado', orderId, data)
    }
  } else if (payment.status === 'failed') {
    await db.rpc('release_order', {
      p_order_id: orderId,
      p_status: 'expired',
      p_note: `Pix ${payment.rawStatus} no provedor.`,
    })
  } else if (payment.status === 'refunded') {
    const { data } = await db.from('orders').select('admin_notes').eq('id', orderId).single()
    const notes = String((data as { admin_notes?: string } | null)?.admin_notes ?? '')
    if (!notes.includes('estornado')) {
      await db
        .from('orders')
        .update({ admin_notes: `${notes}\nATENÇÃO: pagamento ${payment.rawStatus} (estornado) no provedor.`.slice(0, 4000) })
        .eq('id', orderId)
    }
  }
  const { data } = await db.from('orders').select('status').eq('id', orderId).single()
  return ((data as { status?: OrderStatus } | null)?.status ?? null) as OrderStatus | null
}

/**
 * Consulta o provedor para pedidos pendentes (usado pela página do pedido,
 * pelo admin e como alternativa ao webhook no localhost). Limitado a 1
 * consulta a cada 5 s por pedido, de forma atômica no banco.
 */
export async function syncOrderPayment(
  order: Pick<PublicOrder, 'id' | 'status' | 'payment_id' | 'payment_provider' | 'pix_expires_at'>,
  opts: { force?: boolean } = {},
): Promise<OrderStatus> {
  if (order.status !== 'pending') return order.status
  const db = createServiceClient()

  const threshold = new Date(Date.now() - (opts.force ? 0 : 5000)).toISOString()
  const { data: claimed } = await db
    .from('orders')
    .update({ last_payment_check_at: new Date().toISOString() })
    .eq('id', order.id)
    .eq('status', 'pending')
    .or(`last_payment_check_at.is.null,last_payment_check_at.lt.${threshold}`)
    .select('id')
  if (!claimed || claimed.length === 0) return order.status

  const provider = providerByName(order.payment_provider)
  let status: OrderStatus | null = order.status

  if (provider && order.payment_id) {
    try {
      const payment = await provider.getPayment(order.payment_id)
      if (payment) status = await applyProviderPayment(order.id, payment)
    } catch (e) {
      console.error('[orders] sync', order.id, e instanceof Error ? e.message : e)
    }
  }

  // Pix vencido há mais de 10 min e ainda pendente: libera o estoque.
  // (Se o pagamento ainda chegar, mark_order_paid trata como "pago tardio".)
  if (status === 'pending' && order.pix_expires_at && Date.now() > new Date(order.pix_expires_at).getTime() + 10 * 60_000) {
    await db.rpc('release_order', { p_order_id: order.id, p_status: 'expired', p_note: 'Pix expirado sem pagamento.' })
    status = 'expired'
  }
  return status ?? order.status
}
