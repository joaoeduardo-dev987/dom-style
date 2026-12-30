import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Image as ImageIcon, PackagePlus, Truck } from 'lucide-react'
import { Empty, PageTitle, Panel, Stat, StatusBadge } from '@/components/admin/ui'
import { requireAdmin } from '@/lib/auth'
import { formatBRL } from '@/lib/format'
import { createServiceClient } from '@/lib/supabase/server'
import type { OrderStatus } from '@/lib/types'

export const metadata = { title: 'Início' }

type Row = { id: string; number: number; status: OrderStatus; customer_name: string; total_cents: number }

function monthStart() {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString()
}

function firstName(email: string | undefined) {
  const n = (email ?? '').split('@')[0]?.split(/[._-]/)[0] ?? ''
  return n ? n.charAt(0).toUpperCase() + n.slice(1) : ''
}

export default async function DashboardPage() {
  const user = await requireAdmin()
  const db = createServiceClient()

  const [toShip, month, pending, lowStock] = await Promise.all([
    db.from('orders').select('id, number, status, customer_name, total_cents').in('status', ['paid', 'preparing']).order('created_at').limit(20),
    db.from('orders').select('total_cents').in('status', ['paid', 'preparing', 'shipped', 'delivered']).gte('created_at', monthStart()).limit(10000),
    db.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    db.from('product_variants').select('id, color, size, stock, product:products(id, name, images)').lte('stock', 2).order('stock').limit(12),
  ])

  const ship = (toShip.data ?? []) as Row[]
  const monthRows = (month.data ?? []) as { total_cents: number }[]
  const revenue = monthRows.reduce((s, o) => s + o.total_cents, 0)
  const low = (lowStock.data ?? []) as unknown as { id: string; color: string; size: string; stock: number; product: { id: string; name: string; images: string[] } | null }[]
  const name = firstName(user.email)

  return (
    <>
      <PageTitle title={`Olá${name ? `, ${name}` : ''}!`} description="Aqui está o resumo da loja. Use os atalhos abaixo para as tarefas do dia a dia." />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <QuickAction href="/admin/produtos/novo" icon={<PackagePlus className="h-5 w-5" />} title="Cadastrar produto" text="Fotos, preço e tamanhos" />
        <QuickAction href="/admin/pedidos?status=enviar" icon={<Truck className="h-5 w-5" />} title="Pedidos para enviar" text={ship.length ? `${ship.length} aguardando envio` : 'Nada pendente'} />
        <QuickAction href="/admin/banners" icon={<ImageIcon className="h-5 w-5" />} title="Trocar banners" text="Imagens da página inicial" />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Vendido este mês" value={formatBRL(revenue)} hint={`${monthRows.length} ${monthRows.length === 1 ? 'pedido pago' : 'pedidos pagos'}`} tone="green" />
        <Stat label="Para enviar" value={String(ship.length)} hint="Pagos, ainda não enviados" tone={ship.length ? 'amber' : 'neutral'} />
        <Stat label="Esperando o cliente pagar" value={String(pending.count ?? 0)} hint="O Pix vence sozinho se não for pago" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Panel title="Pedidos para enviar" description="Do mais antigo para o mais novo." className="lg:col-span-3">
          {ship.length === 0 ? (
            <Empty title="Tudo enviado!" text="Quando um cliente pagar, o pedido aparece aqui." />
          ) : (
            <ul className="-mx-2 divide-y divide-neutral-100">
              {ship.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/pedidos/${o.id}`} className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-neutral-50">
                    <span className="w-14 shrink-0 text-sm font-semibold text-neutral-900">#{o.number}</span>
                    <span className="min-w-0 flex-1 truncate">{o.customer_name}</span>
                    <StatusBadge status={o.status} />
                    <span className="hidden w-24 text-right tabular-nums sm:block">{formatBRL(o.total_cents)}</span>
                    <ArrowRight className="h-4 w-4 text-neutral-400" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Acabando no estoque" description="Tamanhos com 2 unidades ou menos." className="lg:col-span-2">
          {low.length === 0 ? (
            <Empty title="Estoque em dia" />
          ) : (
            <ul className="-mx-2 divide-y divide-neutral-100">
              {low.map((v) => (
                <li key={v.id}>
                  <Link href={v.product ? `/admin/produtos/${v.product.id}` : '/admin/produtos'} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-neutral-50">
                    <span className="relative h-11 w-9 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                      {v.product?.images[0] && <Image src={v.product.images[0]} alt="" fill sizes="36px" className="object-cover" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{v.product?.name}</span>
                      <span className="block text-[13px] text-neutral-500">
                        {v.color} · {v.size}
                      </span>
                    </span>
                    <span className={`adm-pill ${v.stock === 0 ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>{v.stock === 0 ? 'Esgotado' : `${v.stock} un.`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}

function QuickAction({ href, icon, title, text }: { href: string; icon: React.ReactNode; title: string; text: string }) {
  return (
    <Link href={href} className="adm-card group flex items-center gap-4 p-4 transition hover:border-neutral-300 hover:shadow-md">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-900 text-white">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-neutral-900">{title}</span>
        <span className="block truncate text-sm text-neutral-500">{text}</span>
      </span>
      <ArrowRight className="h-4 w-4 text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-neutral-900" />
    </Link>
  )
}
