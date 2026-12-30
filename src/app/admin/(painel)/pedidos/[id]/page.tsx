import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, MessageCircle, Store } from 'lucide-react'
import { addOrderNoteAction, cancelOrderAction, syncOrderAction, updateOrderStatusAction } from '@/app/admin/actions'
import { Panel, StatusBadge } from '@/components/admin/ui'
import { requireAdmin } from '@/lib/auth'
import { getSettings } from '@/lib/catalog'
import { formatBRL, formatCep, formatCpf, formatDateTime, formatPhone } from '@/lib/format'
import { createServiceClient } from '@/lib/supabase/server'
import { SHIPPING_LABEL, type OrderStatus, type ShippingMethod } from '@/lib/types'

export const metadata = { title: 'Pedido' }

type Order = {
  id: string
  number: number
  status: OrderStatus
  customer_name: string
  email: string
  phone: string
  cpf: string
  cep: string | null
  street: string | null
  address_number: string | null
  complement: string
  district: string | null
  city: string | null
  state: string | null
  shipping_method: ShippingMethod
  subtotal_cents: number
  coupon_code: string | null
  coupon_discount_cents: number
  pix_discount_cents: number
  shipping_cents: number
  total_cents: number
  payment_provider: string
  payment_id: string | null
  pix_expires_at: string | null
  paid_at: string | null
  shipped_at: string | null
  cancelled_at: string | null
  tracking_code: string | null
  admin_notes: string
  created_at: string
  items: { id: string; product_name: string; product_slug: string; image: string | null; color: string; size: string; unit_price_cents: number; quantity: number; line_total_cents: number }[]
}

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const { data } = await createServiceClient()
    .from('orders')
    .select('*, items:order_items(id, product_name, product_slug, image, color, size, unit_price_cents, quantity, line_total_cents)')
    .eq('id', id)
    .maybeSingle()
  if (!data) notFound()
  const o = data as unknown as Order
  const wa = `https://wa.me/55${o.phone}`
  const isPickup = o.shipping_method === 'retirada'
  const settings = isPickup ? await getSettings() : null
  const readyMsg = settings
    ? `Olá, ${o.customer_name.split(' ')[0]}! Seu pedido #${o.number} da Dom Style está pronto para retirada.${settings.pickup_address ? `\n\nEndereço: ${settings.pickup_address}` : ''}${settings.pickup_instructions ? `\n${settings.pickup_instructions}` : ''}\n\nLeve um documento com foto.`
    : ''
  const alerts = o.admin_notes.split('\n').filter((l) => /ATENÇÃO|ALERTA/.test(l))

  return (
    <>
      <Link href="/admin/pedidos" className="mb-4 inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft className="h-4 w-4" /> Voltar para pedidos
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="adm-title">Pedido #{o.number}</h1>
        <StatusBadge status={o.status} />
        <span className="text-sm text-neutral-500">feito em {formatDateTime(o.created_at)}</span>
      </div>

      {alerts.length > 0 && (
        <p className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-[15px] whitespace-pre-line text-red-800">{alerts.join('\n')}</p>
      )}

      <NextStep o={o} readyLink={isPickup ? `${wa}?text=${encodeURIComponent(readyMsg)}` : null} />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="O que o cliente comprou">
            <ul className="divide-y divide-neutral-100">
              {o.items.map((i) => (
                <li key={i.id} className="flex items-center gap-4 py-3">
                  <span className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                    {i.image && <Image src={i.image} alt="" fill sizes="56px" className="object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{i.product_name}</span>
                    <span className="block text-sm text-neutral-600">
                      Tamanho <strong>{i.size}</strong> · {i.color} · {i.quantity} {i.quantity === 1 ? 'unidade' : 'unidades'}
                    </span>
                  </span>
                  <span className="font-medium tabular-nums">{formatBRL(i.line_total_cents)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-neutral-100 pt-3 text-[15px]">
              <Pair k="Produtos" v={formatBRL(o.subtotal_cents)} />
              {o.coupon_discount_cents > 0 && <Pair k={`Cupom ${o.coupon_code}`} v={`-${formatBRL(o.coupon_discount_cents)}`} />}
              {o.pix_discount_cents > 0 && <Pair k="Desconto Pix" v={`-${formatBRL(o.pix_discount_cents)}`} />}
              <Pair k={isPickup ? 'Retirada na loja' : `Frete ${SHIPPING_LABEL[o.shipping_method]}`} v={o.shipping_cents ? formatBRL(o.shipping_cents) : 'Grátis'} />
              <div className="flex justify-between pt-1 text-lg font-semibold">
                <span>Total pago</span>
                <span className="tabular-nums">{formatBRL(o.total_cents)}</span>
              </div>
            </dl>
          </Panel>

          <Panel title="Anotações" description="Só a equipe vê. Ex.: “cliente pediu para embrulhar para presente”.">
            {o.admin_notes && <pre className="mb-4 rounded-xl bg-neutral-50 p-3 font-body text-sm whitespace-pre-wrap text-neutral-700">{o.admin_notes}</pre>}
            <form action={addOrderNoteAction} className="flex gap-2">
              <input type="hidden" name="id" value={o.id} />
              <input name="note" maxLength={500} required placeholder="Escreva uma anotação" className="adm-input" />
              <button type="submit" className="adm-btn shrink-0">Salvar</button>
            </form>
          </Panel>

          {['pending', 'paid', 'preparing'].includes(o.status) && (
            <details className="adm-card group p-5">
              <summary className="cursor-pointer text-sm font-medium text-red-700">Cancelar este pedido</summary>
              <form action={cancelOrderAction} className="mt-4 space-y-3">
                <input type="hidden" name="id" value={o.id} />
                <div>
                  <label htmlFor="reason" className="adm-label">Motivo (opcional)</label>
                  <input id="reason" name="reason" maxLength={300} className="adm-input" />
                </div>
                <label className="flex items-start gap-2 text-sm text-neutral-700">
                  <input type="checkbox" name="confirm" value="sim" required className="mt-0.5 h-4 w-4 accent-red-600" />
                  <span>
                    Confirmo o cancelamento. As peças voltam para o estoque.
                    {o.status !== 'pending' && ' Como o cliente já pagou, devolva o dinheiro pelo Mercado Pago.'}
                  </span>
                </label>
                <button type="submit" className="adm-btn-danger">Cancelar pedido</button>
              </form>
            </details>
          )}
        </div>

        <div className="space-y-6">
          <Panel title="Cliente">
            <p className="font-medium">{o.customer_name}</p>
            <p className="mt-1 text-sm break-all text-neutral-600">{o.email}</p>
            <p className="mt-1 text-sm text-neutral-600">{formatPhone(o.phone)}</p>
            <p className="mt-1 text-sm text-neutral-600">CPF {formatCpf(o.cpf)}</p>
            <a href={wa} target="_blank" rel="noopener noreferrer" className="adm-btn-light mt-4 w-full text-emerald-700">
              <MessageCircle className="h-4 w-4" /> Chamar no WhatsApp
            </a>
          </Panel>
          {isPickup ? (
            <Panel title="Retirada na loja">
              <p className="flex items-start gap-2 text-[15px]">
                <Store className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="whitespace-pre-line">{settings?.pickup_address || 'Endereço de retirada não configurado (Frete e Pix).'}</span>
              </p>
              <p className="mt-2 text-sm text-neutral-600">O cliente não paga frete. Avise pelo WhatsApp quando estiver pronto.</p>
            </Panel>
          ) : (
            <Panel title="Endereço de entrega">
              <p className="text-[15px] leading-relaxed">
                {o.street}, {o.address_number}
                {o.complement && ` — ${o.complement}`}
                <br />
                {o.district} · {o.city}/{o.state}
                <br />
                CEP {o.cep ? formatCep(o.cep) : '—'}
              </p>
              <p className="mt-2 text-sm text-neutral-600">Frete escolhido: {SHIPPING_LABEL[o.shipping_method]}</p>
              {o.tracking_code && <p className="mt-2 text-sm font-medium">Rastreio: {o.tracking_code}</p>}
            </Panel>
          )}
          <Panel title="Pagamento">
            <dl className="space-y-1.5 text-sm">
              <Pair k="Forma" v="Pix" />
              <Pair k="Pago em" v={formatDateTime(o.paid_at)} />
              <Pair k="Enviado em" v={formatDateTime(o.shipped_at)} />
              {o.cancelled_at && <Pair k="Cancelado em" v={formatDateTime(o.cancelled_at)} />}
              <Pair k="Código do pagamento" v={o.payment_id ?? '—'} />
            </dl>
          </Panel>
        </div>
      </div>
    </>
  )
}

function NextStep({ o, readyLink }: { o: Order; readyLink: string | null }) {
  const box = 'adm-card flex flex-col gap-4 border-l-4 p-5 md:flex-row md:items-center md:justify-between'
  if (o.status === 'pending')
    return (
      <div className={`${box} border-l-amber-400`}>
        <div>
          <p className="font-semibold">Esperando o cliente pagar o Pix</p>
          <p className="adm-muted">O Pix vence em {formatDateTime(o.pix_expires_at)}. A confirmação é automática — não precisa fazer nada.</p>
        </div>
        <form action={syncOrderAction}>
          <input type="hidden" name="id" value={o.id} />
          <button type="submit" className="adm-btn-light">Verificar pagamento agora</button>
        </form>
      </div>
    )
  if (o.shipping_method === 'retirada' && (o.status === 'paid' || o.status === 'preparing'))
    return (
      <div className={`${box} border-l-emerald-500`}>
        <div className="md:max-w-sm">
          <p className="font-semibold">{o.status === 'paid' ? 'Pago! Separe as peças para retirada' : 'Separado — esperando o cliente retirar'}</p>
          <p className="adm-muted">O cliente vai buscar na loja. Avise pelo WhatsApp quando estiver pronto e clique em “Cliente retirou” na entrega.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {o.status === 'paid' && (
            <form action={updateOrderStatusAction}>
              <input type="hidden" name="id" value={o.id} />
              <input type="hidden" name="status" value="preparing" />
              <button type="submit" className="adm-btn-light w-full">Estou separando</button>
            </form>
          )}
          {readyLink && (
            <a href={readyLink} target="_blank" rel="noopener noreferrer" className="adm-btn-light text-emerald-700">
              <MessageCircle className="h-4 w-4" /> Avisar que está pronto
            </a>
          )}
          <form action={updateOrderStatusAction}>
            <input type="hidden" name="id" value={o.id} />
            <input type="hidden" name="status" value="delivered" />
            <button type="submit" className="adm-btn w-full">Cliente retirou</button>
          </form>
        </div>
      </div>
    )
  if (o.status === 'paid' || o.status === 'preparing')
    return (
      <div className={`${box} border-l-emerald-500`}>
        <div className="md:max-w-sm">
          <p className="font-semibold">{o.status === 'paid' ? 'Pago! Separe as peças e envie' : 'Em separação — falta enviar'}</p>
          <p className="adm-muted">Depois de postar nos Correios, coloque o código de rastreio e clique em “Marcar como enviado”.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {o.status === 'paid' && (
            <form action={updateOrderStatusAction}>
              <input type="hidden" name="id" value={o.id} />
              <input type="hidden" name="status" value="preparing" />
              <button type="submit" className="adm-btn-light w-full">Estou separando</button>
            </form>
          )}
          <form action={updateOrderStatusAction} className="flex gap-2">
            <input type="hidden" name="id" value={o.id} />
            <input type="hidden" name="status" value="shipped" />
            <input name="tracking_code" required pattern="[A-Za-z0-9\-]{4,60}" placeholder="Código de rastreio" aria-label="Código de rastreio" className="adm-input w-48" />
            <button type="submit" className="adm-btn shrink-0">Marcar como enviado</button>
          </form>
        </div>
      </div>
    )
  if (o.status === 'shipped')
    return (
      <div className={`${box} border-l-violet-500`}>
        <div>
          <p className="font-semibold">A caminho do cliente</p>
          <p className="adm-muted">Rastreio: {o.tracking_code}. Quando o cliente receber, marque como entregue.</p>
        </div>
        <form action={updateOrderStatusAction}>
          <input type="hidden" name="id" value={o.id} />
          <input type="hidden" name="status" value="delivered" />
          <button type="submit" className="adm-btn">Marcar como entregue</button>
        </form>
      </div>
    )
  const text: Partial<Record<OrderStatus, string>> = {
    delivered: o.shipping_method === 'retirada' ? 'O cliente já retirou. Pedido concluído.' : 'Pedido concluído. Nada mais a fazer.',
    cancelled: 'Pedido cancelado. As peças voltaram para o estoque.',
    expired: 'O cliente não pagou a tempo. As peças voltaram para o estoque.',
  }
  return (
    <div className={`${box} border-l-neutral-300`}>
      <p className="font-medium">{text[o.status]}</p>
    </div>
  )
}

function Pair({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-neutral-500">{k}</dt>
      <dd className="text-right break-all tabular-nums">{v}</dd>
    </div>
  )
}
