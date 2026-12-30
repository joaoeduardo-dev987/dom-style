import { NextResponse, type NextRequest } from 'next/server'
import { getOrderByToken, syncOrderPayment } from '@/lib/orders'
import { ipFromHeaders, rateLimit } from '@/lib/rate-limit'

export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const ip = ipFromHeaders(request.headers)
  if (!rateLimit(`status:${ip}`, 40, 60_000).ok) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': '30' } })
  }
  const { token } = await params
  const order = await getOrderByToken(token)
  if (!order) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  const status = order.status === 'pending' ? await syncOrderPayment(order) : order.status
  // Retorna apenas o status: nenhum dado pessoal sai por esta rota.
  return NextResponse.json({ status }, { headers: { 'Cache-Control': 'no-store' } })
}
