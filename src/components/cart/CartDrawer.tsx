'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Minus, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState, useTransition } from 'react'
import { useCart } from '@/components/cart/CartProvider'
import { quoteCartAction } from '@/app/actions/store'
import { formatBRL } from '@/lib/format'

export type Suggestion = {
  productId: string
  slug: string
  name: string
  image: string | null
  priceCents: number
  /** Preenchido quando o produto tem uma única variação em estoque (adiciona direto). */
  variant: { id: string; color: string; size: string; stock: number } | null
}

export function CartDrawer({ suggestions }: { suggestions: Suggestion[] }) {
  const { items, isOpen, close, setQuantity, remove, add, subtotalCents, count, syncFromServer } = useCart()
  const [notice, setNotice] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const panelRef = useRef<HTMLElement>(null)

  // Ao abrir, reconfere preços e disponibilidade no servidor.
  const signature = items.map((i) => `${i.variantId}:${i.quantity}`).join('|')
  useEffect(() => {
    if (!isOpen || items.length === 0) return
    let cancelled = false
    startTransition(async () => {
      const res = await quoteCartAction({
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        shipping: 'pac',
      })
      if (cancelled) return
      if (res.ok) {
        syncFromServer(res.quote.lines)
        setNotice(null)
      } else {
        setNotice(res.message)
      }
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, signature])

  useEffect(() => {
    if (!isOpen) return
    panelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, close])

  if (!isOpen) return null

  const inCart = new Set(items.map((i) => i.productId))
  const visibleSuggestions = suggestions.filter((s) => !inCart.has(s.productId)).slice(0, 2)

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-matte-black/65" onClick={close}>
      <aside
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Sacola de compras"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[460px] flex-col border-l border-outline-variant bg-surface outline-none"
      >
        <header className="shrink-0 border-b border-outline-variant bg-surface">
          <div className="flex h-16 items-center justify-between px-gutter-lg">
            <h2 className="font-headline text-headline-md tracking-wide uppercase">Sua sacola ({count})</h2>
            <button type="button" onClick={close} aria-label="Fechar sacola" className="flex h-12 w-12 items-center justify-center hover:bg-surface-high">
              <X className="h-6 w-6" />
            </button>
          </div>
        </header>

        <div className="flex-1 space-y-gutter-lg overflow-y-auto px-gutter-lg py-gutter-md">
          {notice && <p className="border border-error bg-error/5 p-gutter-sm font-body text-body-sm text-error">{notice}</p>}

          {items.length === 0 ? (
            <div className="flex flex-col items-center gap-gutter-md py-section text-center">
              <p className="font-headline text-headline-md uppercase">Sua sacola está vazia</p>
              <p className="font-body text-body-md text-on-surface-variant">Explore a loja e monte seu look.</p>
              <Link href="/loja" onClick={close} className="btn-primary">
                Ver produtos
              </Link>
            </div>
          ) : (
            <section aria-label="Itens selecionados" className="space-y-gutter-md">
              {items.map((item) => (
                <article key={item.variantId} className="card flex gap-gutter-sm p-gutter-sm">
                  <Link href={`/produto/${item.slug}`} onClick={close} className="relative block h-28 w-24 shrink-0 overflow-hidden bg-surface-container">
                    {item.image && <Image src={item.image} alt={item.name} fill sizes="128px" quality={90} className="object-cover" />}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-gutter-xs">
                        <Link href={`/produto/${item.slug}`} onClick={close} className="truncate font-headline text-headline-sm uppercase">
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => remove(item.variantId)}
                          aria-label={`Remover ${item.name}`}
                          className="flex h-10 w-10 shrink-0 items-center justify-center text-on-surface-variant hover:text-error"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        Cor: {item.color} · Tam: <strong className="text-on-surface">{item.size}</strong>
                      </p>
                    </div>
                    <div className="mt-gutter-sm flex items-end justify-between gap-gutter-sm">
                      <QuantityControl
                        value={item.quantity}
                        max={item.maxQuantity}
                        onChange={(q) => setQuantity(item.variantId, q)}
                        label={item.name}
                      />
                      <p className="font-headline text-headline-sm tabular-nums">{formatBRL(item.priceCents * item.quantity)}</p>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          )}

          {items.length > 0 && visibleSuggestions.length > 0 && (
            <section aria-label="Complete seu look" className="border-t border-outline-variant pt-gutter-sm">
              <h3 className="mb-gutter-sm font-headline text-headline-sm uppercase">Complete seu look</h3>
              <div className="grid grid-cols-2 gap-gutter-sm">
                {visibleSuggestions.map((s) => (
                  <div key={s.productId} className="card flex flex-col justify-between p-gutter-xs">
                    <div className="relative mb-gutter-xs aspect-square overflow-hidden bg-surface-container">
                      {s.image && <Image src={s.image} alt={s.name} fill sizes="240px" quality={90} className="object-cover" />}
                    </div>
                    <div>
                      <p className="truncate font-headline text-label-lg uppercase">{s.name}</p>
                      <p className="mb-gutter-xs font-label text-label-md text-gold-dark tabular-nums">{formatBRL(s.priceCents)}</p>
                      {s.variant ? (
                        <button
                          type="button"
                          onClick={() =>
                            add({
                              variantId: s.variant!.id,
                              productId: s.productId,
                              slug: s.slug,
                              name: s.name,
                              image: s.image,
                              color: s.variant!.color,
                              size: s.variant!.size,
                              priceCents: s.priceCents,
                              maxQuantity: Math.min(10, s.variant!.stock),
                            })
                          }
                          className="min-h-10 w-full border border-matte-black font-label text-label-sm uppercase transition-colors hover:bg-matte-black hover:text-cream"
                        >
                          + Adicionar
                        </button>
                      ) : (
                        <Link
                          href={`/produto/${s.slug}`}
                          onClick={close}
                          className="flex min-h-10 w-full items-center justify-center border border-matte-black font-label text-label-sm uppercase transition-colors hover:bg-matte-black hover:text-cream"
                        >
                          Escolher tamanho
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

        </div>

        {items.length > 0 && (
          <footer className="shrink-0 space-y-gutter-sm border-t border-outline-variant bg-surface-low p-gutter-lg">
            <div className="flex justify-between font-body text-body-md text-on-surface-variant">
              <span>Subtotal</span>
              <span className="font-semibold text-on-surface tabular-nums">{formatBRL(subtotalCents)}</span>
            </div>
            <div className="flex justify-between font-body text-body-md text-on-surface-variant">
              <span>Frete</span>
              <span className="font-label text-label-md text-on-surface uppercase">A calcular</span>
            </div>
            <div className="flex items-center justify-between border-t border-outline-variant pt-gutter-xs">
              <span className="font-headline text-headline-sm uppercase">Total</span>
              <p className="font-headline text-headline-md tabular-nums">{formatBRL(subtotalCents)}</p>
            </div>
            <Link href="/checkout" onClick={close} className="btn-primary w-full font-headline text-headline-sm">
              <span>Finalizar compra</span>
              <ArrowRight className="h-5 w-5" />
            </Link>
          </footer>
        )}
      </aside>
    </div>
  )
}

export function QuantityControl({
  value,
  max,
  onChange,
  label,
}: {
  value: number
  max: number
  onChange: (n: number) => void
  label: string
}) {
  return (
    <div className="inline-flex items-center border border-outline-variant bg-surface">
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        aria-label={`Diminuir quantidade de ${label}`}
        className="flex h-10 w-10 items-center justify-center hover:bg-surface-high"
      >
        <Minus className="h-4 w-4" />
      </button>
      <span className="w-8 text-center font-label text-label-md tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={`Aumentar quantidade de ${label}`}
        className="flex h-10 w-10 items-center justify-center hover:bg-surface-high disabled:opacity-40"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  )
}
