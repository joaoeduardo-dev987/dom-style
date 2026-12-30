import type { Metadata } from 'next'
import { InfoPage } from '@/components/store/InfoPage'

export const metadata: Metadata = { title: 'Sobre a Dom' }

export default function Page() {
  return (
    <InfoPage script="Urban Nobility" title="Sobre a Dom Style">
      <p>
        A Dom Style nasceu nas ruas de São Paulo com uma ideia simples: streetwear masculino com acabamento premium e modelagem
        própria, a um preço justo.
      </p>
      <p>
        Cada peça é desenvolvida com tecidos encorpados, corte boxy exclusivo e detalhes que fazem diferença no dia a dia. Do
        drop de camisetas estampadas aos combos completos, a proposta é a mesma: presença.
      </p>
      <h2>Envio rápido</h2>
      <p>Pedidos pagos via Pix são despachados em até 24h úteis para todo o Brasil.</p>
    </InfoPage>
  )
}
