import type { Metadata } from 'next'
import { InfoPage } from '@/components/store/InfoPage'

export const metadata: Metadata = { title: 'Trocas e Devoluções' }

export default function Page() {
  return (
    <InfoPage script="Sem complicação" title="Trocas e devoluções">
      <p>Você pode pedir a troca de tamanho ou modelo em até 30 dias após o recebimento. Os detalhes e o frete da troca são combinados pelo WhatsApp.</p>
      <h2>Direito de arrependimento</h2>
      <p>
        Conforme o Código de Defesa do Consumidor (art. 49), você pode desistir da compra em até 7 dias corridos após o
        recebimento, com reembolso integral do valor pago via Pix.
      </p>
      <h2>Como solicitar</h2>
      <p>
        Fale com a gente pelo WhatsApp informando o número do pedido. A peça deve estar sem uso, com etiqueta e na embalagem
        original.
      </p>
    </InfoPage>
  )
}
