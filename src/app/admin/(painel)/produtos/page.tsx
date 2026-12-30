import Image from 'next/image'
import Link from 'next/link'
import { Eye, EyeOff, Plus, Search } from 'lucide-react'
import { toggleProductAction } from '@/app/admin/actions'
import { Empty, PageTitle } from '@/components/admin/ui'
import { requireAdmin } from '@/lib/auth'
import { formatBRL, normalizeText } from '@/lib/format'
import { createServiceClient } from '@/lib/supabase/server'

export const metadata = { title: 'Produtos' }

type Row = {
  id: string
  name: string
  price_cents: number
  images: string[]
  hover_image: string | null
  active: boolean
  featured: boolean
  category: { slug: string; name: string } | null
  variants: { stock: number }[]
}

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; excluido?: string }> }) {
  await requireAdmin()
  const sp = await searchParams
  const db = createServiceClient()
  const [{ data }, { data: cats }] = await Promise.all([
    db
      .from('products')
      .select('id, name, price_cents, images, hover_image, active, featured, category:categories(slug, name), variants:product_variants(stock)')
      .order('sort')
      .order('created_at', { ascending: false }),
    db.from('categories').select('slug, name').order('sort'),
  ])
  const all = (data ?? []) as unknown as Row[]
  const categories = (cats ?? []) as { slug: string; name: string }[]
  const q = normalizeText((sp.q ?? '').slice(0, 60))
  const cat = categories.some((c) => c.slug === sp.cat) ? sp.cat! : ''
  const rows = all.filter((p) => (!cat || p.category?.slug === cat) && (!q || normalizeText(p.name).includes(q)))
  const withoutWorn = all.filter((p) => p.active && !p.hover_image).length

  return (
    <>
      <PageTitle title="Produtos" description={`${all.length} produtos cadastrados. Clique em um produto para trocar fotos, preço ou estoque.`}>
        <Link href="/admin/produtos/novo" className="adm-btn">
          <Plus className="h-4 w-4" /> Cadastrar produto
        </Link>
      </PageTitle>

      {sp.excluido && <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Produto excluído.</p>}
      {withoutWorn > 0 && (
        <p className="mb-4 rounded-xl bg-sky-50 p-3 text-sm text-sky-900">
          Dica: {withoutWorn} {withoutWorn === 1 ? 'produto ainda não tem' : 'produtos ainda não têm'} a <strong>foto vestindo</strong> (a que aparece ao passar o mouse).
        </p>
      )}

      <form className="mb-4 flex flex-col gap-2 sm:flex-row" role="search">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input name="q" defaultValue={sp.q ?? ''} placeholder="Buscar produto pelo nome" className="adm-input pl-10" />
        </div>
        <select name="cat" defaultValue={cat} className="adm-input sm:w-52">
          <option value="">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <button type="submit" className="adm-btn-light">Filtrar</button>
      </form>

      {rows.length === 0 ? (
        <div className="adm-card">
          <Empty title="Nenhum produto encontrado">
            <Link href="/admin/produtos/novo" className="adm-btn">Cadastrar produto</Link>
          </Empty>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {rows.map((p) => {
            const stock = p.variants.reduce((s, v) => s + v.stock, 0)
            return (
              <div key={p.id} className={`adm-card flex flex-col overflow-hidden ${p.active ? '' : 'opacity-60'}`}>
                <Link href={`/admin/produtos/${p.id}`} className="group relative block aspect-[3/4] bg-neutral-100">
                  {p.images[0] && <Image src={p.images[0]} alt="" fill sizes="(min-width: 1280px) 18vw, (min-width: 640px) 30vw, 50vw" className="object-cover transition group-hover:opacity-90" />}
                  <span className="absolute top-2 left-2 flex flex-wrap gap-1">
                    {!p.active && <span className="adm-pill bg-neutral-900 text-white">Escondido</span>}
                    {p.featured && <span className="adm-pill bg-amber-100 text-amber-900">Destaque</span>}
                  </span>
                </Link>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <Link href={`/admin/produtos/${p.id}`} className="line-clamp-2 text-sm font-medium hover:underline">{p.name}</Link>
                  <p className="text-[13px] text-neutral-500">{p.category?.name ?? 'Sem categoria'}</p>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <span className="font-semibold tabular-nums">{formatBRL(p.price_cents)}</span>
                    <span className={`adm-pill ${stock === 0 ? 'bg-red-50 text-red-700' : stock <= 5 ? 'bg-amber-50 text-amber-800' : 'bg-neutral-100 text-neutral-700'}`}>
                      {stock === 0 ? 'Esgotado' : `${stock} em estoque`}
                    </span>
                  </div>
                  <form action={toggleProductAction} className="mt-2">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="field" value="active" />
                    <input type="hidden" name="value" value={String(!p.active)} />
                    <button type="submit" className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[13px] text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-50 hover:text-neutral-900">
                      {p.active ? <><EyeOff className="h-3.5 w-3.5" /> Esconder da loja</> : <><Eye className="h-3.5 w-3.5" /> Mostrar na loja</>}
                    </button>
                  </form>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
