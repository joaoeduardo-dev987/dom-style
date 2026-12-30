'use client'

import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useCart } from '@/components/cart/CartProvider'
import { whatsappUrl } from '@/components/store/WhatsAppButton'
import type { Variant } from '@/lib/types'

type P = { id: string; slug: string; name: string; image: string | null; priceCents: number }

export function BuyBox({ product, variants }: { product: P; variants: Variant[] }) {
  const { add } = useCart()
  const router = useRouter()

  const colors = useMemo(() => {
    const map = new Map<string, { name: string; hex: string | null; stock: number }>()
    for (const v of variants) {
      const c = map.get(v.color) ?? { name: v.color, hex: v.color_hex, stock: 0 }
      c.stock += v.stock
      map.set(v.color, c)
    }
    return [...map.values()]
  }, [variants])

  const [color, setColor] = useState(() => colors.find((c) => c.stock > 0)?.name ?? colors[0]?.name ?? '')
  const sizes = variants.filter((v) => v.color === color)
  const single = sizes.length === 1 ? sizes[0]! : null
  const [variantId, setVariantId] = useState<string | null>(single && single.stock > 0 ? single.id : null)
  const [error, setError] = useState<string | null>(null)
  const [guide, setGuide] = useState(false)

  const selected = variants.find((v) => v.id === variantId && v.color === color) ?? null
  const soldOut = variants.every((v) => v.stock <= 0)

  const pickColor = (c: string) => {
    setColor(c)
    setError(null)
    const s = variants.filter((v) => v.color === c)
    const keep = s.find((v) => v.size === selected?.size && v.stock > 0)
    setVariantId(keep?.id ?? (s.length === 1 && s[0]!.stock > 0 ? s[0]!.id : null))
  }

  const addToCart = (goToCheckout: boolean) => {
    if (!selected) {
      setError('Selecione um tamanho.')
      return
    }
    add({
      variantId: selected.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.image,
      color: selected.color,
      size: selected.size,
      priceCents: product.priceCents,
      maxQuantity: Math.min(10, selected.stock),
    })
    if (goToCheckout) router.push('/checkout')
  }

  if (soldOut) {
    const wa = whatsappUrl(`Olá! Quero ser avisado quando o produto "${product.name}" voltar ao estoque.`)
    return (
      <div className="flex flex-col gap-gutter-sm">
        <p className="border border-outline-variant bg-surface-high p-gutter-md font-label text-label-lg uppercase">Esgotado</p>
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-outline w-full">
            Avise-me quando chegar
          </a>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {colors.length > 1 || (colors[0] && colors[0].name !== 'Único') ? (
        <div>
          <p className="mb-gutter-sm font-label text-label-md uppercase">
            Cor: <span className="text-on-surface-variant">{color}</span>
          </p>
          <div className="flex items-center gap-gutter-md">
            {colors.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => pickColor(c.name)}
                aria-label={c.name}
                aria-pressed={c.name === color}
                disabled={c.stock <= 0}
                title={c.stock <= 0 ? `${c.name} (esgotado)` : c.name}
                style={{ backgroundColor: c.hex ?? '#ccc' }}
                className={`h-9 w-9 rounded-full border border-outline-variant disabled:opacity-30 ${c.name === color ? 'ring-2 ring-matte-black ring-offset-2' : ''}`}
              />
            ))}
          </div>
        </div>
      ) : null}

      <div>
        <div className="mb-gutter-sm flex items-center justify-between">
          <span className="font-label text-label-md uppercase">Tamanho</span>
          <button type="button" onClick={() => setGuide(true)} className="font-body text-body-md underline">
            Guia de tamanhos
          </button>
        </div>
        <div className="grid grid-cols-4 gap-gutter-sm" role="radiogroup" aria-label="Tamanho">
          {sizes.map((v) => {
            const on = v.id === variantId
            const out = v.stock <= 0
            return (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={out}
                onClick={() => {
                  setVariantId(v.id)
                  setError(null)
                }}
                className={`relative min-h-12 border font-label text-label-lg ${
                  on ? 'border-matte-black bg-matte-black text-cream' : 'border-outline-variant bg-surface-lowest'
                } disabled:cursor-not-allowed disabled:text-on-surface-variant/50 disabled:line-through`}
              >
                {v.size}
              </button>
            )
          })}
        </div>
        {selected && selected.stock <= 3 && (
          <p className="mt-gutter-xs font-label text-label-sm text-error uppercase">Últimas {selected.stock} unidades</p>
        )}
        {error && (
          <p role="alert" className="mt-gutter-xs font-body text-body-sm text-error">
            {error}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
        <button type="button" onClick={() => addToCart(false)} className="btn-primary w-full">
          Adicionar à sacola
        </button>
        <button type="button" onClick={() => addToCart(true)} className="btn-outline w-full">
          Comprar agora
        </button>
      </div>

      {guide && <SizeGuide onClose={() => setGuide(false)} />}
    </div>
  )
}

function SizeGuide({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-matte-black/65 p-gutter-md" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Guia de tamanhos" onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-surface p-gutter-lg">
        <div className="mb-gutter-md flex items-center justify-between">
          <h2 className="font-headline text-headline-md uppercase">Guia de tamanhos</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="flex h-10 w-10 items-center justify-center">
            <X className="h-5 w-5" />
          </button>
        </div>
        <SizeTable />
        <p className="mt-gutter-md font-body text-body-sm text-on-surface-variant">
          Medidas da peça em centímetros. Modelagem boxy: se preferir mais ajustado, escolha um tamanho abaixo.
        </p>
      </div>
    </div>
  )
}

export function SizeTable() {
  const rows = [
    ['P', '54', '70', '1,65–1,72'],
    ['M', '57', '72', '1,72–1,78'],
    ['G', '60', '74', '1,78–1,84'],
    ['GG', '63', '76', '1,84–1,92'],
  ]
  return (
    <table className="w-full border-collapse text-left font-body text-body-md">
      <thead>
        <tr className="border-b border-outline-variant font-label text-label-md uppercase">
          <th className="py-gutter-xs">Tam.</th>
          <th className="py-gutter-xs">Largura</th>
          <th className="py-gutter-xs">Compr.</th>
          <th className="py-gutter-xs">Altura (m)</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r[0]} className="border-b border-outline-variant tabular-nums">
            {r.map((c, i) => (
              <td key={i} className="py-gutter-xs">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
