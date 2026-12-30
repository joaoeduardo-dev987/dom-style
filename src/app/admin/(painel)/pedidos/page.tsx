import Link from 'next/link'
import { ArrowRight, Search } from 'lucide-react'
import { Empty, PageTitle, Panel, StatusBadge } from '@/components/admin/ui'
import { requireAdmin } from '@/lib/auth'
import { formatBRL, formatDateTime } from '@/lib/format'
import { createServiceClient } from '@/lib/supabase/server'
import type { OrderStatus } from '@/lib/types'

export const metadata = { title: 'Pedidos' }

const PER_PAGE = 30

const TABS: { key: string; label: string; statuses: OrderStatus[] | null }[] = [
  { key: 'enviar', label: 'Para enviar', statuses: ['paid', 'preparing'] },
  { key: 'aguardando', label: 'Aguardando pagamento', statuses: ['pending'] },
  { key: 'enviados', label: 'Enviados', statuses: ['shipped'] },
  { key: 'concluidos', label: 'Concluídos', statuses: ['delivered'] },
  { key: 'cancelados', label: 'Cancelados / vencidos', statuses: ['cancelled', 'expired'] },
  { key: 'todos', label: 'Todos', statuses: null },
]

type Row = {
  id: string
  number: number
  status: OrderStatus
  customer_name: string
  city: string | null
  state: string | null
  total_cents: number
  shipping_method: string
  created_at: string
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; p?: string }> }) {
  await requireAdmin()
  const sp = await searchParams
  const tab = TABS.find((t) => t.key === sp.status) ?? TABS[0]!
  // Sanitiza a busca: impede injeção de filtros do PostgREST (vírgulas, parênteses, curingas).
  const q = (sp.q ?? '').replace(/[^\p{L}\p{N}@._ -]/gu, '').trim().slice(0, 60)
  const page = Math.max(1, Math.min(1000, Number.parseInt(sp.p ?? '1', 10) || 1))

  let query = createServiceClient()
    .from('orders')
    .select('id, number, status, customer_name, city, state, total_cents, shipping_method, created_at', { count: 'exact' })
    .order('created_at', { ascending: tab.key === 'enviar' })
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1)
  // Na busca, procura em todos os pedidos (ignora a aba).
  if (tab.statuses && !q) query = query.in('status', tab.statuses)
  if (q) {
    const digits = q.replace(/\D/g, '')
    if (/^#?\d+$/.test(q) && digits.length <= 9) query = query.eq('number', Number(digits))
    else if (/^\d{11}$/.test(digits) && digits.length === q.replace(/[.\- ]/g, '').length) query = query.eq('cpf', digits)
    else query = query.or(`customer_name.ilike.%${q}%,email.ilike.%${q}%`)
  }
  const { data, count } = await query
  const rows = (data ?? []) as Row[]
  const pages = Math.max(1, Math.ceil((count ?? 0) / PER_PAGE))
  const link = (p: number) => `/admin/pedidos?status=${tab.key}${q ? `&q=${encodeURIComponent(q)}` : ''}&p=${p}`

  return (
    <>
      <PageTitle title="Pedidos" description="Clique em um pedido para ver os dados do cliente e marcar como enviado." />

      <form className="mb-4 flex gap-2" role="search">
        <input type="hidden" name="status" value={tab.key} />
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input name="q" defaultValue={q} placeholder="Buscar por número, nome, e-mail ou CPF" className="adm-input pl-10" />
        </div>
        <button type="submit" className="adm-btn">Buscar</button>
      </form>

      {!q && (
        <nav aria-label="Situação dos pedidos" className="scrollbar-none mb-4 flex gap-1.5 overflow-x-auto">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/admin/pedidos?status=${t.key}`}
              aria-current={t.key === tab.key ? 'page' : undefined}
              className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${t.key === tab.key ? 'bg-neutral-900 font-medium text-white' : 'bg-white text-neutral-600 ring-1 ring-neutral-200 hover:text-neutral-900'}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      )}

      <Panel className="p-2! md:p-2!">
        {rows.length === 0 ? (
          <Empty title={q ? 'Nenhum pedido encontrado' : 'Nenhum pedido aqui'} text={q ? 'Confira o que foi digitado.' : undefined} />
        ) : (
          <ul className="divide-y divide-neutral-100">
            {rows.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/pedidos/${o.id}`} className="flex items-center gap-3 rounded-xl px-3 py-3.5 hover:bg-neutral-50 md:gap-4">
                  <span className="w-16 shrink-0 font-semibold">#{o.number}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{o.customer_name}</span>
                    <span className="block truncate text-[13px] text-neutral-500">
                      {formatDateTime(o.created_at)} · {o.shipping_method === 'retirada' ? 'Retirada na loja' : `${o.city}/${o.state} · ${o.shipping_method.toUpperCase()}`}
                    </span>
                  </span>
                  <StatusBadge status={o.status} />
                  <span className="hidden w-24 text-right font-medium tabular-nums sm:block">{formatBRL(o.total_cents)}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-neutral-400" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          {page > 1 ? <Link href={link(page - 1)} className="adm-btn-light">← Anteriores</Link> : <span />}
          <span className="text-neutral-500">Página {page} de {pages}</span>
          {page < pages ? <Link href={link(page + 1)} className="adm-btn-light">Próximos →</Link> : <span />}
        </div>
      )}
    </>
  )
}
