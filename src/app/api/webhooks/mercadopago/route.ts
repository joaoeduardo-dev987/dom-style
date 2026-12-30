import { NextResponse, type NextRequest } from 'next/server'
import { env } from '@/lib/env'
import { applyProviderPayment } from '@/lib/orders'
import { mercadoPago, verifyMercadoPagoSignature } from '@/lib/payments/mercadopago'
import { ipFromHeaders, rateLimit } from '@/lib/rate-limit'
import { createServiceClient } from '@/lib/supabase/server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Webhook do Mercado Pago.
 * 1. Valida a assinatura HMAC (x-signature) com a chave secreta.
 * 2. NUNCA confia no corpo: busca o pagamento direto na API do Mercado Pago.
 * 3. Confere id do pagamento, pedido (external_reference) e valor exato.
 * 4. Idempotente: notificações repetidas não têm efeito.
 */
export async function POST(request: NextRequest) {
  const ip = ipFromHeaders(request.headers)
  if (!rateLimit(`webhook:${ip}`, 120, 60_000).ok) return new NextResponse(null, { status: 429 })

  const { MERCADOPAGO_WEBHOOK_SECRET, PIX_PROVIDER } = env()
  if (PIX_PROVIDER !== 'mercadopago') return new NextResponse(null, { status: 404 })

  const raw = await request.text()
  if (raw.length > 64_000) return new NextResponse(null, { status: 413 })

  let body: { type?: string; action?: string; data?: { id?: string | number } } = {}
  try {
    body = raw ? JSON.parse(raw) : {}
  } catch {
    return new NextResponse(null, { status: 400 })
  }

  const url = request.nextUrl
  const dataId = url.searchParams.get('data.id') ?? (body.data?.id != null ? String(body.data.id) : null)
  const type = url.searchParams.get('type') ?? body.type ?? null

  const signatureValid = verifyMercadoPagoSignature({
    signature: request.headers.get('x-signature'),
    requestId: request.headers.get('x-request-id'),
    dataId,
    secret: MERCADOPAGO_WEBHOOK_SECRET,
  })

  const db = createServiceClient()
  await db.from('payment_events').insert({
    provider: 'mercadopago',
    event_type: type ? String(type).slice(0, 60) : null,
    resource_id: dataId ? dataId.slice(0, 60) : null,
    signature_valid: signatureValid,
    // Guarda só metadados, não dados pessoais do pagador.
    payload: { action: body.action ?? null, type: body.type ?? null },
  })

  // Sem segredo configurado (apenas desenvolvimento) ainda é seguro processar,
  // porque o estado vem da API do Mercado Pago. Em produção o segredo é obrigatório.
  if (!signatureValid && (MERCADOPAGO_WEBHOOK_SECRET || process.env.NODE_ENV === 'production')) {
    return new NextResponse(null, { status: 401 })
  }

  if (type !== 'payment' || !dataId || !/^[0-9]{1,30}$/.test(dataId)) {
    return NextResponse.json({ ignored: true })
  }

  try {
    const payment = await mercadoPago.getPayment(dataId)
    if (!payment || !payment.externalReference || !UUID.test(payment.externalReference)) return NextResponse.json({ ignored: true })

    const { data: order } = await db
      .from('orders')
      .select('id, payment_id')
      .eq('id', payment.externalReference)
      .maybeSingle()
    if (!order || (order as { payment_id: string | null }).payment_id !== payment.id) {
      return NextResponse.json({ ignored: true })
    }
    await applyProviderPayment((order as { id: string }).id, payment)
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[webhook] mercadopago', e instanceof Error ? e.message : e)
    // 500 faz o Mercado Pago tentar novamente mais tarde.
    return new NextResponse(null, { status: 500 })
  }
}
