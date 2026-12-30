import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { NewsletterForm } from '@/components/store/NewsletterForm'
import { ProductCard } from '@/components/store/ProductCard'
import { getAllProducts, getBanners, getCategories, groupOf, sortProducts } from '@/lib/catalog'
import { GROUP_LABEL, type Banner, type ProductGroup, type ProductWithVariants } from '@/lib/types'

/** Quantas peças cada seção mostra na página inicial antes do "Ver mais". */
const PER_SECTION = 16

export default async function HomePage() {
  const [all, categories, banners] = await Promise.all([getAllProducts(), getCategories(), getBanners()])
  const products = sortProducts(all.filter((p) => p.active))
  const roupas = products.filter((p) => groupOf(p) === 'roupas')
  const calcados = products.filter((p) => groupOf(p) === 'calcados')

  return (
    <>
      {banners.hero && <HeroBanner banner={banners.hero} />}

      {categories.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-gutter-md py-gutter-lg md:px-gutter-lg md:py-gutter-xl">
          <div className="scrollbar-none flex items-start gap-gutter-md overflow-x-auto md:justify-center md:gap-gutter-xl">
            {categories.map((c) => (
              <Link key={c.slug} href={`/loja?categoria=${c.slug}`} className="group flex w-20 shrink-0 flex-col items-center gap-gutter-xs md:w-24">
                <span className="relative block h-20 w-20 overflow-hidden rounded-full border border-outline-variant bg-surface-container md:h-24 md:w-24">
                  {c.image_url && (
                    <Image src={c.image_url} alt="" fill sizes="96px" quality={90} className="object-cover transition-transform duration-300 group-hover:scale-105" />
                  )}
                </span>
                <span className="text-center font-label text-label-sm uppercase">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <ProductSection group="roupas" products={roupas} priority />
      {banners['meio-1'] && <WideBanner banner={banners['meio-1']} />}
      <ProductSection group="calcados" products={calcados} />
      {banners['meio-2'] && <WideBanner banner={banners['meio-2']} />}

      <section className="bg-matte-black px-gutter-md py-section text-cream md:px-gutter-lg">
        <div className="mx-auto flex max-w-xl flex-col items-center gap-gutter-md text-center">
          <h2 className="font-headline text-headline-mobile uppercase md:text-headline-lg">Novidades no seu e-mail</h2>
          <p className="font-body text-body-lg text-cream/80">Seja o primeiro a saber dos lançamentos e reposições.</p>
          <NewsletterForm />
        </div>
      </section>
    </>
  )
}

const SECTION_COPY: Record<ProductGroup, { title: string; subtitle: string }> = {
  roupas: { title: 'Todas as roupas', subtitle: 'Camisetas, polos, conjuntos e bermudas' },
  calcados: { title: 'Todos os tênis', subtitle: 'Tênis e chinelos para fechar o look' },
}

function ProductSection({ group, products, priority = false }: { group: ProductGroup; products: ProductWithVariants[]; priority?: boolean }) {
  if (products.length === 0) return null
  const href = `/loja?grupo=${group}`
  const copy = SECTION_COPY[group]
  return (
    <section aria-labelledby={`secao-${group}`} className="mx-auto max-w-[1360px] px-gutter-md py-section md:px-gutter-lg">
      <header className="mb-gutter-lg flex flex-col items-center gap-gutter-xs text-center md:mb-gutter-xl">
        <h2 id={`secao-${group}`} className="font-headline text-headline-mobile font-bold italic uppercase md:text-headline-lg">
          {copy.title}
        </h2>
        <p className="font-label text-label-md tracking-widest text-on-surface-variant uppercase italic">{copy.subtitle}</p>
      </header>
      <div className="grid grid-cols-2 gap-x-gutter-md gap-y-gutter-lg md:gap-x-gutter-lg lg:grid-cols-4">
        {products.slice(0, PER_SECTION).map((p, i) => (
          <ProductCard key={p.id} product={p} priority={priority && i < 4} />
        ))}
      </div>
      <div className="mt-gutter-xl flex justify-center">
        <Link href={href} className="btn-primary min-w-48" aria-label={`Ver mais: ${GROUP_LABEL[group]}`}>
          Ver mais
        </Link>
      </div>
    </section>
  )
}

function HeroBanner({ banner }: { banner: Banner }) {
  return (
    <section className="relative flex min-h-[520px] w-full items-end overflow-hidden bg-matte-black md:min-h-[620px]">
      {banner.image_desktop && (
        <Image src={banner.image_desktop} alt={banner.title} fill preload sizes="100vw" quality={90} className={`object-cover object-top ${banner.image_mobile ? 'hidden md:block' : ''}`} />
      )}
      {banner.image_mobile && <Image src={banner.image_mobile} alt={banner.title} fill preload sizes="100vw" quality={90} className="object-cover object-top md:hidden" />}
      <div className="absolute inset-0 bg-gradient-to-t from-matte-black/85 via-matte-black/30 to-transparent md:bg-gradient-to-r md:from-matte-black/85 md:via-matte-black/35" />
      <div className="relative z-10 mx-auto flex w-full max-w-[1360px] flex-col items-start gap-gutter-sm px-gutter-md pt-section pb-gutter-xl md:gap-gutter-md md:px-gutter-xl md:pb-section">
        {banner.title && <h1 className="max-w-2xl font-headline text-display-mobile text-cream uppercase md:text-display-lg">{banner.title}</h1>}
        {banner.subtitle && <p className="max-w-lg font-body text-body-md text-cream/90 md:text-body-lg">{banner.subtitle}</p>}
        {banner.button_label && (
          <Link href={banner.link} className="btn-gold-outline mt-gutter-xs">
            {banner.button_label}
          </Link>
        )}
      </div>
    </section>
  )
}

function WideBanner({ banner }: { banner: Banner }) {
  return (
    <Link href={banner.link} className="group relative flex min-h-[320px] items-end overflow-hidden bg-matte-black md:min-h-[440px]">
      {banner.image_desktop && (
        <Image
          src={banner.image_desktop}
          alt={banner.title}
          fill
          sizes="100vw"
          quality={90}
          className={`object-cover transition-transform duration-700 group-hover:scale-[1.03] ${banner.image_mobile ? 'hidden md:block' : ''}`}
        />
      )}
      {banner.image_mobile && <Image src={banner.image_mobile} alt={banner.title} fill sizes="100vw" quality={90} className="object-cover md:hidden" />}
      <div className="absolute inset-0 bg-gradient-to-t from-matte-black/85 via-matte-black/25 to-transparent" />
      <div className="relative z-10 mx-auto flex w-full max-w-[1360px] flex-col items-start gap-gutter-xs px-gutter-md py-gutter-xl md:px-gutter-xl">
        {banner.title && <h2 className="font-headline text-headline-mobile text-cream uppercase md:text-display-mobile">{banner.title}</h2>}
        {banner.subtitle && <p className="max-w-lg font-body text-body-md text-cream/85">{banner.subtitle}</p>}
        {banner.button_label && (
          <span className="mt-gutter-xs inline-flex items-center gap-gutter-xs font-label text-label-lg text-cream uppercase underline underline-offset-4">
            {banner.button_label} <ArrowRight className="h-4 w-4" />
          </span>
        )}
      </div>
    </Link>
  )
}
