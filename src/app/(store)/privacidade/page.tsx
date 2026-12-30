import type { Metadata } from 'next'
import { InfoPage } from '@/components/store/InfoPage'

export const metadata: Metadata = { title: 'Política de Privacidade' }

export default function Page() {
  return (
    <InfoPage script="LGPD" title="Política de privacidade">
      <p>
        Coletamos apenas os dados necessários para processar e entregar seu pedido: nome, e-mail, celular, CPF (exigido para
        emissão de nota fiscal e para o pagamento Pix) e endereço de entrega.
      </p>
      <h2>Como usamos</h2>
      <p>
        Seus dados são usados para gerar a cobrança Pix, emitir a nota fiscal, enviar o pedido e falar com você sobre ele. O
        e-mail da newsletter é usado apenas para enviar novidades e pode ser removido a qualquer momento.
      </p>
      <h2>Segurança</h2>
      <p>
        O site usa conexão criptografada (HTTPS). Não armazenamos dados bancários: o pagamento é feito diretamente no app do
        seu banco via Pix. O acesso aos pedidos é restrito à equipe autorizada.
      </p>
      <h2>Seus direitos</h2>
      <p>Você pode pedir acesso, correção ou exclusão dos seus dados pelo nosso WhatsApp.</p>
    </InfoPage>
  )
}
