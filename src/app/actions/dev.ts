'use server'

import { createServiceClient } from '@/lib/supabase/server'
import { env } from '@/lib/env'
import { getOrderByToken } from '@/lib/orders'

/**
 * Somente para testes locais com PIX_PROVIDER=mock. Em produção (ou com o
 * provedor real) esta ação não faz nada.
 */
export async function simulateMockPaymentAction(token: string): Promise<{ ok: boolean }> {
  if (process.env.NODE_ENV === 'production' || env().PIX_PROVIDER !== 'mock') return { ok: false }
  const order = await getOrderByToken(token)
  if (!order || order.payment_provider !== 'mock' || order.status !== 'pending' || !order.payment_id) return { ok: false }
  const { data, error } = await createServiceClient().rpc('mark_order_paid', {
    p_order_id: order.id,
    p_payment_id: order.payment_id,
    p_amount_cents: order.total_cents,
  })
  return { ok: !error && (data === 'paid' || data === 'paid_late') }
}
