'use server'

import { z } from 'zod'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { placeOrder, quoteOrder } from '@/lib/orders'
import { createServiceClient } from '@/lib/supabase/server'
import { addressSchema, cartItemsSchema, checkoutSchema, couponSchema, firstError, shippingSchema } from '@/lib/validation'
import type { Quote } from '@/lib/types'

export type QuoteResult = { ok: true; quote: Quote } | { ok: false; message: string; variantId?: string }

const quoteSchema = z.object({
  items: cartItemsSchema,
  shipping: shippingSchema,
  coupon: couponSchema.optional().default(''),
})

/** Recalcula a sacola no servidor (preço, frete, cupom, desconto Pix). */
export async function quoteCartAction(input: unknown): Promise<QuoteResult> {
  const ip = await clientIp()
  if (!rateLimit(`quote:${ip}`, 90, 60_000).ok) {
    return { ok: false, message: 'Muitas tentativas. Aguarde um instante.' }
  }
  const parsed = quoteSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Sacola inválida. Recarregue a página.' }
  // A loja não trabalha com cupons: qualquer código enviado é ignorado.
  return quoteOrder(parsed.data.items, parsed.data.shipping, '')
}

export type PlaceOrderResult = { ok: true; token: string } | { ok: false; message: string; variantId?: string }

export async function placeOrderAction(input: unknown): Promise<PlaceOrderResult> {
  const ip = await clientIp()
  const limit = rateLimit(`order:${ip}`, 8, 10 * 60_000)
  if (!limit.ok) {
    return { ok: false, message: `Muitas tentativas de pedido. Tente novamente em ${Math.ceil(limit.retryAfterSec / 60)} min.` }
  }
  const parsed = checkoutSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) }
  const d = parsed.data
  if (d.website) return { ok: false, message: 'Não foi possível concluir o pedido.' }

  // Limite adicional por CPF, contra abuso de reserva de estoque.
  if (!rateLimit(`order-cpf:${d.cpf}`, 5, 60 * 60_000).ok) {
    return { ok: false, message: 'Muitos pedidos pendentes para este CPF. Aguarde ou fale conosco no WhatsApp.' }
  }

  // Entrega exige endereço completo; na retirada o endereço não é guardado.
  let address = { cep: null, street: null, number: null, complement: '', district: null, city: null, state: null } as {
    cep: string | null
    street: string | null
    number: string | null
    complement: string
    district: string | null
    city: string | null
    state: string | null
  }
  if (d.shipping !== 'retirada') {
    const addr = addressSchema.safeParse(input)
    if (!addr.success) return { ok: false, message: firstError(addr.error) }
    address = addr.data
  }

  return placeOrder({
    customer: { name: d.name, email: d.email, phone: d.phone, cpf: d.cpf, ...address },
    items: d.items,
    shipping: d.shipping,
    coupon: '', // cupons desativados na loja
  })
}

const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email())

export async function subscribeNewsletterAction(
  _prev: { ok: boolean; message: string } | null,
  formData: FormData,
): Promise<{ ok: boolean; message: string }> {
  const ip = await clientIp()
  if (!rateLimit(`news:${ip}`, 5, 10 * 60_000).ok) return { ok: false, message: 'Muitas tentativas. Tente mais tarde.' }
  if (String(formData.get('website') ?? '') !== '') return { ok: true, message: 'Pronto!' }
  const parsed = emailSchema.safeParse(formData.get('email'))
  if (!parsed.success) return { ok: false, message: 'Digite um e-mail válido.' }
  const { error } = await createServiceClient()
    .from('newsletter_subscribers')
    .upsert({ email: parsed.data }, { onConflict: 'email', ignoreDuplicates: true })
  if (error) {
    console.error('[newsletter]', error.message)
    return { ok: false, message: 'Não foi possível cadastrar agora. Tente novamente.' }
  }
  // Mesma resposta para e-mail novo ou já cadastrado (não revela a base).
  return { ok: true, message: 'Pronto! Você vai receber nossas novidades por e-mail.' }
}
