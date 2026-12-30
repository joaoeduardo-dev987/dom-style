import type { Metadata } from 'next'
import Link from 'next/link'
import { ProductCard } from '@/components/store/ProductCard'
import { applyFilters, getAllProducts, getCategories, parseFilters, sortProducts } from '@/lib/catalog'
import { GROUP_LABEL, SHOE_CATEGORIES } from '@/lib/types'

export const metadata: Metadata = { title: 'Loja' }

export default async function LojaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const filters = parseFilters(sp)
  const [all, categories] = await Promise.all([getAllProducts(), getCategories()])

  const filtered = sortProducts(applyFilters(all, filters))
  const visible = filtered.slice(0, filters.limite)

  const category = categories.find((c) => c.slug === filters.categoria)
  // Grupo da página: o pedido explicitamente, ou o da categoria aberta.
  const group = filters.grupo || (category ? (SHOE_CATEGORIES.includes(category.slug) ? 'calcados' : 'roupas') : '')
  const groupCats = group ? categories.filter((c) => (SHOE_CATEGORIES.includes(c.slug) ? 'calcados' : 'roupas') === group) : categories
  const title = filters.q ? `Busca: “${filters.q}”` : (category?.name ?? (group ? GROUP_LABEL[group] : 'Todos os produtos'))

  const more = new URLSearchParams()
  if (filters.categoria) more.set('categoria', filters.categoria)
  if (filters.grupo) more.set('grupo', filters.grupo)
  if (filters.q) more.set('q', filters.q)
  more.set('limite', String(filters.limite + 12))

  const links = [
    { href: group ? `/loja?grupo=${group}` : '/loja', label: 'Tudo', active: !filters.categoria },
    ...groupCats.map((c) => ({ href: `/loja?categoria=${c.slug}`, label: c.name, active: c.slug === filters.categoria })),
  ]

  return (
    <div className="mx-auto w-full max-w-[1360px] px-gutter-md py-gutter-lg md:px-gutter-lg md:py-gutter-xl">
      <header className="mb-gutter-lg flex flex-col gap-gutter-sm md:mb-gutter-xl">
        <div className="flex flex-wrap items-baseline gap-gutter-sm">
          <h1 className="font-headline text-headline-mobile uppercase md:text-headline-lg">{title}</h1>
          <span className="font-body text-body-md text-on-surface-variant tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'peça' : 'peças'}
          </span>
        </div>
        {!filters.q && groupCats.length > 1 && (
          <nav aria-label="Categorias" className="scrollbar-none -mx-gutter-md flex gap-gutter-lg overflow-x-auto px-gutter-md">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={l.active ? 'page' : undefined}
                className={`shrink-0 border-b-2 pb-1 font-label text-label-md uppercase transition-colors ${l.active ? 'border-matte-black text-on-surface' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-gutter-md py-section text-center">
          <p className="font-headline text-headline-md uppercase">Nenhuma peça encontrada</p>
          <Link href="/loja" className="btn-outline">Ver todos os produtos</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-gutter-md gap-y-gutter-lg md:grid-cols-3 md:gap-x-gutter-lg xl:grid-cols-4">
          {visible.map((p, i) => (
            <ProductCard key={p.id} product={p} priority={i < 4} sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw" />
          ))}
        </div>
      )}

      {visible.length < filtered.length && (
        <div className="flex justify-center py-gutter-xl">
          <Link href={`/loja?${more.toString()}`} scroll={false} className="btn-outline w-full md:w-auto">
            Carregar mais peças
          </Link>
        </div>
      )}
    </div>
  )
}
