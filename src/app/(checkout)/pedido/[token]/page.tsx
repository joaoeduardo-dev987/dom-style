import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import QRCode from 'qrcode'
import { CircleCheck, Clock, MapPin, Package, Store, Truck } from 'lucide-react'
import { PixPayment } from '@/components/checkout/PixPayment'
import { formatBRL, formatDateTime } from '@/lib/format'
import { getOrderByToken, syncOrderPayment } from '@/lib/orders'
import { getSettings } from '@/lib/catalog'
import { SHIPPING_LABEL, STATUS_LABEL } from '@/lib/types'

export const metadata: Metadata = { title: 'Seu pedido', robots: { index: false, follow: false }, referrer: 'no-referrer' }

export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  let order = await getOrderByToken(token)
  if (!order) notFound()

  if (order.status === 'pending') {
    const status = await syncOrderPayment(order)
    if (status !== order.status) order = (await getOrderByToken(token)) ?? order
  }

  const pending = order.status === 'pending'
  const paidLike = ['paid', 'preparing', 'shipped', 'delivered'].includes(order.status)
  const isPickup = order.shipping_method === 'retirada'
  const settings = isPickup ? await getSettings() : null
  const qrDataUrl =
    pending && order.pix_qr_code
      ? await QRCode.toDataURL(order.pix_qr_code, { errorCorrectionLevel: 'M', margin: 1, width: 320, color: { dark: '#0B0B0B', light: '#FFFFFF' } })
      : null
  const firstName = order.customer_name.split(' ')[0]
  const devMock = order.payment_provider === 'mock' && process.env.NODE_ENV !== 'production'

  return (
    <div className="mx-auto grid w-full max-w-[1180px] grid-cols-1 items-start gap-gutter-lg px-gutter-md py-gutter-lg md:px-gutter-lg lg:grid-cols-12 lg:gap-gutter-xl lg:py-gutter-xl">
      <div className="space-y-gutter-lg lg:col-span-7">
        <div>
          <span className="font-script text-script text-gold-dark">Obrigado, {firstName}</span>
          <h1 className="font-headline text-headline-mobile uppercase md:text-headline-lg">Pedido #{order.number}</h1>
          <p className="font-body text-body-md text-on-surface-variant">Feito em {formatDateTime(order.created_at)}</p>
        </div>

        {pending && qrDataUrl && order.pix_qr_code && order.pix_expires_at ? (
          <PixPayment
            token={order.public_token}
            qrDataUrl={qrDataUrl}
            code={order.pix_qr_code}
            totalCents={order.total_cents}
            expiresAt={order.pix_expires_at}
            devMock={devMock}
          />
        ) : paidLike ? (
          <section className="card space-y-gutter-md border-success p-gutter-lg">
            <div className="flex items-center gap-gutter-sm text-success">
              <CircleCheck className="h-8 w-8" />
              <h2 className="font-headline text-headline-md uppercase">Pagamento confirmado</h2>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Recebemos seu Pix{order.paid_at ? ` em ${formatDateTime(order.paid_at)}` : ''}.{' '}
              {isPickup ? 'Avisamos pelo WhatsApp quando o pedido estiver pronto para retirar.' : 'Você receberá as atualizações de envio no e-mail informado.'}
            </p>
            <ol className="grid grid-cols-3 gap-gutter-sm text-center">
              <Step icon={<CircleCheck className="h-5 w-5" />} label="Pago" done />
              <Step icon={<Package className="h-5 w-5" />} label="Em separação" done={['preparing', 'shipped', 'delivered'].includes(order.status)} />
              {isPickup ? (
                <Step icon={<Store className="h-5 w-5" />} label="Retirado" done={order.status === 'delivered'} />
              ) : (
                <Step icon={<Truck className="h-5 w-5" />} label="Enviado" done={['shipped', 'delivered'].includes(order.status)} />
              )}
            </ol>
            {isPickup && <PickupBox address={settings!.pickup_address} instructions={settings!.pickup_instructions} />}
            {order.tracking_code && (
              <p className="border border-outline-variant bg-surface-low p-gutter-sm font-body text-body-md">
                Código de rastreio: <strong className="font-label tracking-wider">{order.tracking_code}</strong>
              </p>
            )}
          </section>
        ) : (
          <section className="card space-y-gutter-md p-gutter-lg">
            <div className="flex items-center gap-gutter-sm">
              <Clock className="h-7 w-7" />
              <h2 className="font-headline text-headline-md uppercase">{STATUS_LABEL[order.status]}</h2>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              {order.status === 'expired'
                ? 'O prazo para pagamento do Pix terminou e os itens voltaram ao estoque. Nenhum valor foi cobrado.'
                : 'Este pedido foi cancelado. Se você já pagou, fale com a gente pelo WhatsApp.'}
            </p>
            <Link href="/loja" className="btn-primary">Voltar para a loja</Link>
          </section>
        )}

        <p className="font-body text-body-sm text-on-surface-variant">
          Guarde este link: é a única forma de acompanhar o pedido sem login. Não compartilhe com outras pessoas.
        </p>
      </div>

      <aside className="card space-y-gutter-md p-gutter-lg lg:col-span-5">
        <h2 className="border-b border-outline-variant pb-gutter-sm font-headline text-headline-md uppercase">Resumo</h2>
        <div className="space-y-gutter-sm">
          {order.items.map((i, idx) => (
            <div key={idx} className="flex items-center gap-gutter-sm">
              <div className="relative h-16 w-14 shrink-0 overflow-hidden bg-surface-container">
                {i.image && <Image src={i.image} alt={i.product_name} fill sizes="56px" className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-headline text-label-lg uppercase">{i.product_name}</p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {i.color} · Tam {i.size} · Qtd {i.quantity}
                </p>
              </div>
              <span className="font-label text-label-lg tabular-nums">{formatBRL(i.line_total_cents)}</span>
            </div>
          ))}
        </div>
        <div className="space-y-gutter-xs border-t border-outline-variant pt-gutter-sm font-body text-body-md">
          <Line label="Subtotal" value={formatBRL(order.subtotal_cents)} />
          {order.coupon_discount_cents > 0 && <Line label={`Cupom ${order.coupon_code}`} value={`-${formatBRL(order.coupon_discount_cents)}`} />}
          <Line label={isPickup ? 'Retirada na loja' : `Frete (${SHIPPING_LABEL[order.shipping_method]})`} value={order.shipping_cents ? formatBRL(order.shipping_cents) : 'Grátis'} />
          {order.pix_discount_cents > 0 && <Line label="Desconto Pix" value={`-${formatBRL(order.pix_discount_cents)}`} />}
          <div className="flex items-baseline justify-between border-t border-outline-variant pt-gutter-sm">
            <span className="font-headline text-headline-sm uppercase">Total</span>
            <span className="font-headline text-headline-mobile tabular-nums">{formatBRL(order.total_cents)}</span>
          </div>
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">{isPickup ? 'Retirada na loja' : `Entrega em ${order.city}/${order.state}`}</p>
      </aside>
    </div>
  )
}

function Step({ icon, label, done }: { icon: React.ReactNode; label: string; done: boolean }) {
  return (
    <li className={`flex flex-col items-center gap-gutter-xs border p-gutter-sm ${done ? 'border-success text-success' : 'border-outline-variant text-on-surface-variant'}`}>
      {icon}
      <span className="font-label text-label-sm uppercase">{label}</span>
    </li>
  )
}

function PickupBox({ address, instructions }: { address: string; instructions: string }) {
  return (
    <div className="space-y-gutter-xs border border-outline-variant bg-surface-low p-gutter-sm">
      <p className="flex items-center gap-gutter-xs font-label text-label-md uppercase">
        <MapPin className="h-4 w-4" /> Local de retirada
      </p>
      <p className="font-body text-body-md whitespace-pre-line">{address || 'Vamos combinar o local e o horário pelo WhatsApp.'}</p>
      {instructions && <p className="font-body text-body-sm whitespace-pre-line text-on-surface-variant">{instructions}</p>}
      <p className="font-body text-body-sm text-on-surface-variant">Leve um documento com foto.</p>
    </div>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-on-surface-variant">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
}
