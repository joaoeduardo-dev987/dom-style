export type CreatePixInput = {
  orderId: string
  amountCents: number
  description: string
  expiresAt: Date
  payer: { name: string; email: string; cpf: string }
}

export type PixCharge = {
  paymentId: string
  /** Código "Pix Copia e Cola" (BR Code). O QR Code é gerado a partir dele. */
  qrCode: string
  ticketUrl: string | null
}

export type ProviderPayment = {
  id: string
  status: 'pending' | 'approved' | 'failed' | 'refunded'
  rawStatus: string
  amountCents: number
  externalReference: string | null
}

export interface PixProvider {
  name: 'mercadopago' | 'mock'
  createPix(input: CreatePixInput): Promise<PixCharge>
  getPayment(paymentId: string): Promise<ProviderPayment | null>
}
