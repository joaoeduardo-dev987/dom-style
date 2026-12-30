import type { Metadata } from 'next'
import { InfoPage } from '@/components/store/InfoPage'
import { SizeTable } from '@/components/store/BuyBox'

export const metadata: Metadata = { title: 'Guia de Medidas' }

export default function Page() {
  return (
    <InfoPage script="Caimento certo" title="Guia de medidas">
      <p>Medidas das camisetas e polos, em centímetros, com a peça esticada sobre uma superfície plana.</p>
      <SizeTable />
      <p>Nossa modelagem é boxy (mais larga e reta). Se preferir um caimento mais ajustado, escolha um tamanho abaixo.</p>
      <h2>Calçados</h2>
      <p>Os tênis seguem a numeração brasileira padrão. Os chinelos são vendidos em numeração dupla (ex.: 39/40).</p>
    </InfoPage>
  )
}
