'use client'

import { Check } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useCart } from '@/components/cart/CartProvider'
import { sortSizes } from '@/lib/format'

export type QuickVariant = { id: string; color: string; color_hex: string | null; size: string; stock: number }
type P = { id: string; slug: string; name: string; image: string | null; priceCents: number }

/** Tamanhos clicáveis no card: um clique coloca a peça na sacola (que fica salva no navegador). */
export function QuickAdd({ product, variants }: { product: P; variants: QuickVariant[] }) {
  const { add } = useCart()

  const colors = useMemo(() => {
    const map = new Map<string, { name: string; hex: string | null; stock: number }>()
    for (const v of variants) {
      const c = map.get(v.color) ?? { name: v.color, hex: v.color_hex, stock: 0 }
      c.stock += Math.max(0, v.stock)
      map.set(v.color, c)
    }
    return [...map.values()].filter((c) => c.stock > 0)
  }, [variants])

  const [color, setColor] = useState(colors[0]?.name ?? '')
  const [added, setAdded] = useState<string | null>(null)

  if (colors.length === 0) return <p className="font-body text-body-sm text-on-surface-variant">Esgotado</p>

  const current = colors.some((c) => c.name === color) ? color : colors[0]!.name
  const bySize = new Map(variants.filter((v) => v.color === current && v.stock > 0).map((v) => [v.size, v]))
  const sizes = sortSizes([...bySize.keys()])

  const pick = (size: string) => {
    const v = bySize.get(size)
    if (!v) return
    add({
      variantId: v.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.image,
      color: v.color,
      size: v.size,
      priceCents: product.priceCents,
      maxQuantity: Math.min(10, v.stock),
    })
    setAdded(v.id)
    window.setTimeout(() => setAdded((a) => (a === v.id ? null : a)), 1600)
  }

  return (
    <div className="flex flex-col gap-gutter-xs pt-1">
      {colors.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={`Cor de ${product.name}`}>
          {colors.map((c) => (
            <button
              key={c.name}
              type="button"
              role="radio"
              aria-checked={c.name === current}
              aria-label={c.name}
              title={c.name}
              onClick={() => setColor(c.name)}
              style={{ backgroundColor: c.hex ?? '#ccc' }}
              className={`h-4 w-4 rounded-full border border-outline-variant transition ${c.name === current ? 'ring-1 ring-matte-black ring-offset-2' : 'hover:scale-110'}`}
            />
          ))}
          <span className="ml-1 font-body text-body-sm text-on-surface-variant">{current}</span>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5" aria-label="Escolha o tamanho para adicionar à sacola">
        {sizes.map((size) => {
          const v = bySize.get(size)!
          const done = added === v.id
          return (
            <button
              key={size}
              type="button"
              onClick={() => pick(size)}
              aria-label={`Adicionar ${product.name}, tamanho ${size}${colors.length > 1 ? `, cor ${current}` : ''}, à sacola`}
              title={`Adicionar tamanho ${size} à sacola`}
              className={`flex h-8 min-w-9 items-center justify-center border px-2 font-label text-label-md tabular-nums transition-colors ${
                done ? 'border-matte-black bg-matte-black text-cream' : 'border-outline-variant text-on-surface hover:border-matte-black hover:bg-matte-black hover:text-cream'
              }`}
            >
              {done ? <Check className="h-4 w-4" aria-hidden="true" /> : size}
            </button>
          )
        })}
      </div>
    </div>
  )
}
