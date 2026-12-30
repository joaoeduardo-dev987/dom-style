import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { env } from '@/lib/env'
import type { CreatePixInput, PixCharge, PixProvider, ProviderPayment } from '@/lib/payments/types'

const API = 'https://api.mercadopago.com'

const paymentSchema = z.object({
  id: z.union([z.number(), z.string()]).transform(String),
  status: z.string(),
  transaction_amount: z.number(),
  external_reference: z.string().nullable().optional(),
  currency_id: z.string().optional(),
  payment_method_id: z.string().optional(),
  date_of_expiration: z.string().nullable().optional(),
  point_of_interaction: z
    .object({
      transaction_data: z
        .object({
          qr_code: z.string().nullable().optional(),
          qr_code_base64: z.string().nullable().optional(),
          ticket_url: z.string().nullable().optional(),
        })
        .partial()
        .optional(),
    })
    .partial()
    .optional(),
})

/** Data no formato exigido pelo Mercado Pago, em horário de Brasília. */
function toMpDate(d: Date): string {
  return new Date(d.getTime() - 3 * 3600_000).toISOString().replace('Z', '-03:00')
}

function mapStatus(s: string): ProviderPayment['status'] {
  if (s === 'approved') return 'approved'
  if (s === 'pending' || s === 'in_process' || s === 'authorized') return 'pending'
  if (s === 'refunded' || s === 'charged_back') return 'refunded'
  return 'failed' // cancelled, rejected, expired...
}

async function mpFetch(path: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env().MERCADOPAGO_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    // Não registra o corpo inteiro (pode conter dados do pagador)
    const msg = (body as { message?: string } | null)?.message ?? 'erro desconhecido'
    throw new Error(`Mercado Pago ${res.status}: ${String(msg).slice(0, 200)}`)
  }
  return body
}

export const mercadoPago: PixProvider = {
  name: 'mercadopago',

  async createPix(input: CreatePixInput): Promise<PixCharge> {
    const [first, ...rest] = input.payer.name.split(' ')
    const { siteUrl } = env()
    const body = {
      transaction_amount: Number((input.amountCents / 100).toFixed(2)),
      description: input.description.slice(0, 200),
      payment_method_id: 'pix',
      external_reference: input.orderId,
      date_of_expiration: toMpDate(input.expiresAt),
      // O Mercado Pago só aceita notificação em URL pública https
      ...(siteUrl.startsWith('https://') ? { notification_url: `${siteUrl}/api/webhooks/mercadopago` } : {}),
      payer: {
        email: input.payer.email,
        first_name: first,
        last_name: rest.join(' ') || first,
        identification: { type: 'CPF', number: input.payer.cpf },
      },
    }
    const raw = await mpFetch('/v1/payments', {
      method: 'POST',
      // Idempotência: repetir a chamada para o mesmo pedido não cria 2 cobranças
      headers: { 'X-Idempotency-Key': `order-${input.orderId}` },
      body: JSON.stringify(body),
    })
    const p = paymentSchema.parse(raw)
    const qr = p.point_of_interaction?.transaction_data?.qr_code
    if (!qr) throw new Error('Mercado Pago não retornou o código Pix')
    if (Math.round(p.transaction_amount * 100) !== input.amountCents) {
      throw new Error('Valor da cobrança diferente do pedido')
    }
    return {
      paymentId: p.id,
      qrCode: qr,
      ticketUrl: p.point_of_interaction?.transaction_data?.ticket_url ?? null,
    }
  },

  async getPayment(paymentId: string): Promise<ProviderPayment> {
    if (!/^[0-9]{1,30}$/.test(paymentId)) throw new Error('payment id inválido')
    const p = paymentSchema.parse(await mpFetch(`/v1/payments/${paymentId}`))
    return {
      id: p.id,
      status: mapStatus(p.status),
      rawStatus: p.status,
      amountCents: Math.round(p.transaction_amount * 100),
      externalReference: p.external_reference ?? null,
    }
  },
}

/**
 * Valida o cabeçalho x-signature do webhook do Mercado Pago.
 * Manifesto: id:{data.id};request-id:{x-request-id};ts:{ts};
 */
export function verifyMercadoPagoSignature(params: {
  signature: string | null
  requestId: string | null
  dataId: string | null
  secret: string
}): boolean {
  const { signature, requestId, dataId, secret } = params
  if (!signature || !secret || !dataId) return false
  const parts = Object.fromEntries(
    signature.split(',').map((kv) => {
      const [k, ...v] = kv.split('=')
      return [k?.trim() ?? '', v.join('=').trim()]
    }),
  )
  const ts = parts.ts
  const v1 = parts.v1
  if (!ts || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) return false

  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId
  let manifest = `id:${id};`
  if (requestId) manifest += `request-id:${requestId};`
  manifest += `ts:${ts};`

  const expected = createHmac('sha256', secret).update(manifest).digest()
  const received = Buffer.from(v1, 'hex')
  return received.length === expected.length && timingSafeEqual(received, expected)
}
