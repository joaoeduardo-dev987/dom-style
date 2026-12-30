import Image from 'next/image'
import Link from 'next/link'
import { QuickAdd } from '@/components/store/QuickAdd'
import { formatBRL } from '@/lib/format'
import type { ProductWithVariants } from '@/lib/types'

export function ProductCard({
  product,
  priority = false,
  sizes = '(min-width: 1024px) 25vw, 50vw',
}: {
  product: ProductWithVariants
  priority?: boolean
  sizes?: string
}) {
  const soldOut = !product.variants.some((v) => v.stock > 0)
  const main = product.images[0]
  // Foto de alguém vestindo; sem ela, usa a 2ª foto da peça (se houver).
  const hover = product.hover_image ?? product.images[1]
  const badge = soldOut ? 'ESGOTADO' : product.badge
  const goldBadge = !soldOut && !!badge && /%|COMBO/i.test(badge)
  const href = `/produto/${product.slug}`

  return (
    <div className="group flex h-full flex-col bg-surface">
      <Link href={href} className="relative block aspect-[3/4] w-full overflow-hidden bg-surface-container" tabIndex={-1} aria-hidden="true">
        {main && (
          <Image
            src={main}
            alt=""
            fill
            sizes={sizes}
            quality={90}
            preload={priority}
            className={`object-cover transition-opacity duration-300 ${hover ? 'group-hover:opacity-0' : ''} ${soldOut ? 'opacity-80' : ''}`}
          />
        )}
        {hover && <Image src={hover} alt="" fill sizes={sizes} quality={90} className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100" />}
        {badge && (
          <span
            className={`absolute top-gutter-sm left-gutter-sm px-gutter-sm py-gutter-xs font-label text-label-sm uppercase ${
              soldOut ? 'bg-surface-highest text-on-surface-variant' : goldBadge ? 'bg-gold text-matte-black' : 'bg-matte-black text-cream'
            }`}
          >
            {badge}
          </span>
        )}
      </Link>
      <div className="flex flex-col gap-1 pt-gutter-sm">
        <h3 className="font-headline text-headline-sm uppercase">
          <Link href={href} className="hover:underline hover:underline-offset-4">
            {product.name}
          </Link>
        </h3>
        <div className="flex flex-wrap items-baseline gap-gutter-xs tabular-nums">
          {product.compare_at_cents && !soldOut && (
            <span className="font-body text-body-sm text-on-surface-variant line-through">{formatBRL(product.compare_at_cents)}</span>
          )}
          <span className={`font-label text-label-lg ${soldOut ? 'text-on-surface-variant' : ''}`}>{formatBRL(product.price_cents)}</span>
        </div>
        <QuickAdd
          product={{ id: product.id, slug: product.slug, name: product.name, image: main ?? null, priceCents: product.price_cents }}
          variants={product.variants.map((v) => ({ id: v.id, color: v.color, color_hex: v.color_hex, size: v.size, stock: v.stock }))}
        />
      </div>
    </div>
  )
}
