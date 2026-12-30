import { Eye, EyeOff, Star, Trash2 } from 'lucide-react'
import { createReviewAction, deleteReviewAction, toggleReviewAction } from '@/app/admin/actions'
import { Empty, PageTitle, Panel } from '@/components/admin/ui'
import { requireAdmin } from '@/lib/auth'
import { createServiceClient } from '@/lib/supabase/server'

export const metadata = { title: 'Avaliações' }

type Review = { id: string; author: string; size_info: string | null; rating: number; body: string; approved: boolean; product: { name: string } | null }

export default async function ReviewsPage() {
  await requireAdmin()
  const db = createServiceClient()
  const [{ data }, { data: products }] = await Promise.all([
    db.from('reviews').select('id, author, size_info, rating, body, approved, product:products(name)').order('created_at', { ascending: false }).limit(200),
    db.from('products').select('id, name').order('name'),
  ])
  const rows = (data ?? []) as unknown as Review[]

  return (
    <>
      <PageTitle title="Avaliações" description="Depoimentos que aparecem na página do produto. Publique só o que clientes de verdade enviaram (por exemplo, pelo WhatsApp)." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Panel title="Avaliações cadastradas" className="lg:col-span-3">
          {rows.length === 0 ? (
            <Empty title="Nenhuma avaliação ainda" />
          ) : (
            <ul className="divide-y divide-neutral-100">
              {rows.map((r) => (
                <li key={r.id} className={`flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between ${r.approved ? '' : 'opacity-60'}`}>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{r.author}</span>
                      <span className="flex text-amber-500" aria-label={`${r.rating} de 5 estrelas`}>
                        {Array.from({ length: 5 }, (_, i) => (
                          <Star key={i} className={`h-3.5 w-3.5 ${i < r.rating ? 'fill-current' : 'text-neutral-300'}`} />
                        ))}
                      </span>
                      {!r.approved && <span className="adm-pill bg-neutral-100 text-neutral-600">Escondida</span>}
                    </p>
                    <p className="text-[13px] text-neutral-500">
                      {r.product?.name ?? 'Todos os produtos'}
                      {r.size_info && ` · ${r.size_info}`}
                    </p>
                    <p className="mt-1 text-[15px] text-neutral-800">{r.body}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <form action={toggleReviewAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="value" value={String(!r.approved)} />
                      <button type="submit" className="adm-btn-light min-h-9 px-3 text-sm">
                        {r.approved ? <><EyeOff className="h-4 w-4" /> Esconder</> : <><Eye className="h-4 w-4" /> Mostrar</>}
                      </button>
                    </form>
                    <form action={deleteReviewAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <button type="submit" aria-label="Excluir avaliação" title="Excluir" className="adm-btn-light min-h-9 px-3 text-red-700">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Adicionar avaliação" className="lg:col-span-2">
          <form action={createReviewAction} className="space-y-4">
            <div>
              <label htmlFor="product_id" className="adm-label">Produto</label>
              <select id="product_id" name="product_id" className="adm-input">
                <option value="">Todos os produtos</option>
                {((products ?? []) as { id: string; name: string }[]).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="author" className="adm-label">Nome do cliente</label>
              <input id="author" name="author" required maxLength={60} placeholder="Ex.: Lucas M." className="adm-input" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="size_info" className="adm-label">Tamanho <span className="font-normal text-neutral-400">(opcional)</span></label>
                <input id="size_info" name="size_info" maxLength={80} placeholder="Ex.: G, 1,82 m" className="adm-input" />
              </div>
              <div>
                <label htmlFor="rating" className="adm-label">Nota</label>
                <select id="rating" name="rating" defaultValue="5" className="adm-input">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="body" className="adm-label">O que o cliente disse</label>
              <textarea id="body" name="body" required maxLength={1000} rows={3} className="adm-input" />
            </div>
            <button type="submit" className="adm-btn w-full">Publicar avaliação</button>
          </form>
        </Panel>
      </div>
    </>
  )
}
