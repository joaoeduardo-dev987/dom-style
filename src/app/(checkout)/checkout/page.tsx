import type { Metadata } from 'next'
import { CheckoutForm } from '@/components/checkout/CheckoutForm'
import { getSettings } from '@/lib/catalog'

export const metadata: Metadata = { title: 'Finalizar compra' }

export default async function CheckoutPage() {
  const s = await getSettings()
  return (
    <CheckoutForm
      sedexCents={s.sedex_cents}
      pacCents={s.pac_cents}
      freeShippingMinCents={s.free_shipping_min_cents}
      pickup={{ enabled: s.pickup_enabled, address: s.pickup_address, instructions: s.pickup_instructions }}
    />
  )
}
