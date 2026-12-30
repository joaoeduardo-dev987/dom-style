import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronDown } from 'lucide-react'
import { BuyBox } from '@/components/store/BuyBox'
import { Gallery } from '@/components/store/Gallery'
import { getAllProducts, getProductBySlug, getReviews, groupOf } from '@/lib/catalog'
import { formatBRL } from '@/lib/format'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const product = await getProductBySlug(slug)
  if (!product) return { title: 'Produto não encontrado' }
  return {
    title: product.name,
    description: product.description.slice(0, 160),
    openGraph: { images: product.images[0] ? [product.images[0]] : [] },
  }
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params
  const product = await getProductBySlug(slug)
  if (!product) notFound()

  const [reviews, all] = await Promise.all([getReviews(product.id), getAllProducts()])
  // "Combine com": peças do outro grupo (roupa sugere calçado e vice-versa) com estoque.
  const combine = all
    .filter((p) => p.id !== product.id && groupOf(p) !== groupOf(product) && p.variants.some((v) => v.stock > 0))
    .slice(0, 4)
  const rating = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null
  const photos = [...product.images, ...(product.hover_image ? [product.hover_image] : [])]

  return (
    <div className="mx-auto w-full max-w-[1360px] px-gutter-md py-gutter-lg md:px-gutter-lg">
      <nav aria-label="Breadcrumb" className="mb-gutter-lg flex flex-wrap items-center gap-gutter-xs font-body text-body-sm text-on-surface-variant">
        <Link href="/" className="hover:underline">Início</Link>
        <span>/</span>
        {product.category && (
          <>
            <Link href={`/loja?categoria=${product.category.slug}`} className="hover:underline">
              {product.category.name}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="text-on-surface">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12 lg:gap-gutter-xl">
        <div className="lg:col-span-7">
          <Gallery images={photos} name={product.name} badge={product.badge} />
        </div>

        <div className="flex flex-col gap-gutter-md lg:sticky lg:top-24 lg:col-span-5">
          <div>
            <span className="font-label text-label-sm tracking-widest text-on-surface-variant uppercase">
              {product.category?.name ?? 'Dom Style'}
              {rating ? ` · ★ ${rating.toFixed(1)} (${reviews.length} ${reviews.length === 1 ? 'avaliação' : 'avaliações'})` : ''}
            </span>
            <h1 className="mt-gutter-xs font-headline text-headline-mobile uppercase md:text-headline-lg">{product.name}</h1>
          </div>

          <div className="flex items-baseline gap-gutter-sm border-b border-outline-variant pb-gutter-md tabular-nums">
            {product.compare_at_cents && (
              <span className="font-body text-body-md text-on-surface-variant line-through">{formatBRL(product.compare_at_cents)}</span>
            )}
            <span className="font-headline text-headline-md">{formatBRL(product.price_cents)}</span>
          </div>

          {product.combo_items.length > 0 && (
            <div className="flex flex-col gap-gutter-xs border border-outline-variant bg-surface-low p-gutter-md">
              <p className="font-label text-label-md uppercase">Peças inclusas neste combo:</p>
              <ul className="space-y-1 font-body text-body-md text-on-surface-variant">
                {product.combo_items.map((i) => (
                  <li key={i}>• {i}</li>
                ))}
              </ul>
            </div>
          )}

          <BuyBox
            product={{
              id: product.id,
              slug: product.slug,
              name: product.name,
              image: product.images[0] ?? null,
              priceCents: product.price_cents,
            }}
            variants={product.variants}
          />

          <div className="divide-y divide-outline-variant border-b border-outline-variant">
            <Accordion title={product.is_combo ? 'Descrição do combo' : 'Descrição'} open>
              {product.description}
            </Accordion>
            {product.composition && <Accordion title="Composição">{product.composition}</Accordion>}
            <Accordion title="Entrega e trocas">
              Enviamos para todo o Brasil por SEDEX ou PAC, após a confirmação do Pix. Trocas em até 30 dias após o recebimento — veja a{' '}
              <Link href="/trocas" className="underline">política de trocas</Link>.
            </Accordion>
          </div>
        </div>
      </div>

      {reviews.length > 0 && (
        <section className="mt-section border-t border-outline-variant pt-gutter-xl">
          <h2 className="mb-gutter-lg font-headline text-headline-md uppercase">Avaliações reais ({rating?.toFixed(1)} ★)</h2>
          <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-3">
            {reviews.map((r) => (
              <article key={r.id} className="card flex gap-gutter-md p-gutter-md">
                {r.image_url && (
                  <div className="relative h-24 w-20 shrink-0 overflow-hidden">
                    <Image src={r.image_url} alt={`Foto do cliente ${r.author}`} fill sizes="80px" className="object-cover" />
                  </div>
                )}
                <div>
                  <p className="font-label text-label-md">
                    {r.author} · ★ {r.rating.toFixed(1)}
                  </p>
                  {r.size_info && <p className="mb-gutter-xs font-body text-body-sm text-on-surface-variant">{r.size_info}</p>}
                  <p className="font-body text-body-md">{r.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {combine.length > 0 && (
        <section className="mt-section border-t border-outline-variant pt-gutter-xl">
          <h2 className="mb-gutter-lg font-headline text-headline-md uppercase">Combine com</h2>
          <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
            {combine.map((p) => (
              <Link key={p.id} href={`/produto/${p.slug}`} className="flex flex-col">
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-surface-container">
                  {p.images[0] && <Image src={p.images[0]} alt={p.name} fill sizes="(min-width: 1024px) 25vw, 50vw" quality={90} className="object-cover" />}
                </div>
                <h3 className="pt-gutter-xs font-headline text-headline-sm uppercase">{p.name}</h3>
                <p className="font-label text-label-md tabular-nums">{formatBRL(p.price_cents)}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function Accordion({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between py-gutter-sm">
        <span className="font-label text-label-lg uppercase">{title}</span>
        <ChevronDown className="h-5 w-5 transition-transform duration-150 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pb-gutter-md font-body text-body-md whitespace-pre-line text-on-surface-variant">{children}</div>
    </details>
  )
}
