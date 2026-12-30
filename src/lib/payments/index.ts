import 'server-only'
import { randomBytes } from 'node:crypto'
import { env } from '@/lib/env'
import { mercadoPago } from '@/lib/payments/mercadopago'
import type { PixProvider } from '@/lib/payments/types'

/**
 * Provedor de testes para o localhost. Gera um código Pix fictício (não é
 * pagável). O pagamento é simulado por um botão que só existe fora de produção.
 */
const mock: PixProvider = {
  name: 'mock',
  async createPix(input) {
    if (process.env.NODE_ENV === 'production') throw new Error('mock desabilitado em produção')
    const id = `mock_${randomBytes(12).toString('hex')}`
    const amount = (input.amountCents / 100).toFixed(2)
    return {
      paymentId: id,
      qrCode: `00020126580014BR.GOV.BCB.PIX0136TESTE-DOMSTYLE-NAO-PAGAVEL5204000053039865406${amount}5802BR5909DOM STYLE6009SAO PAULO62070503***6304TEST`,
      ticketUrl: null,
    }
  },
  async getPayment() {
    return null
  },
}

export function pixProvider(): PixProvider {
  return env().PIX_PROVIDER === 'mercadopago' ? mercadoPago : mock
}

export function providerByName(name: string): PixProvider | null {
  if (name === 'mercadopago') return mercadoPago
  if (name === 'mock' && process.env.NODE_ENV !== 'production') return mock
  return null
}
