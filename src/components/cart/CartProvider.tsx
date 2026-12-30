'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react'

export type CartItem = {
  variantId: string
  productId: string
  slug: string
  name: string
  image: string | null
  color: string
  size: string
  /** Somente para exibição: o valor cobrado é sempre recalculado no servidor. */
  priceCents: number
  quantity: number
  maxQuantity: number
}

type CartContextValue = {
  items: CartItem[]
  count: number
  subtotalCents: number
  isOpen: boolean
  open: () => void
  close: () => void
  add: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void
  setQuantity: (variantId: string, quantity: number) => void
  remove: (variantId: string) => void
  clear: () => void
  syncFromServer: (lines: { variant_id: string; unit_price_cents: number }[]) => void
}

const KEY = 'domstyle:cart:v1'
const MAX_LINES = 20
const MAX_QTY = 10
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const CartContext = createContext<CartContextValue | null>(null)

function sanitize(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return []
  const out: CartItem[] = []
  for (const r of raw.slice(0, MAX_LINES)) {
    if (!r || typeof r !== 'object') continue
    const i = r as Record<string, unknown>
    if (typeof i.variantId !== 'string' || !UUID.test(i.variantId)) continue
    const quantity = Math.floor(Number(i.quantity))
    const priceCents = Math.floor(Number(i.priceCents))
    if (!Number.isFinite(quantity) || quantity < 1 || !Number.isFinite(priceCents) || priceCents < 0) continue
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
    const image = str(i.image, 500)
    out.push({
      variantId: i.variantId,
      productId: str(i.productId, 36),
      slug: str(i.slug, 120).replace(/[^a-z0-9-]/g, ''),
      name: str(i.name, 120),
      // Só aceita imagens locais ou https (nada de javascript:/data:)
      image: image.startsWith('/') || image.startsWith('https://') ? image : null,
      color: str(i.color, 40),
      size: str(i.size, 12),
      priceCents,
      quantity: Math.min(quantity, MAX_QTY),
      maxQuantity: Math.min(Math.max(1, Math.floor(Number(i.maxQuantity)) || MAX_QTY), MAX_QTY),
    })
  }
  return out
}

// --- armazenamento externo (localStorage) sincronizado entre abas
const listeners = new Set<() => void>()
let snapshot: CartItem[] = []
let loaded = false
const EMPTY: CartItem[] = []

function load() {
  if (loaded) return
  loaded = true
  try {
    snapshot = sanitize(JSON.parse(localStorage.getItem(KEY) ?? '[]'))
  } catch {
    snapshot = []
  }
}

function write(next: CartItem[]) {
  snapshot = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {}
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false
      load()
      cb()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

function getSnapshot() {
  load()
  return snapshot
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY)
  const [isOpen, setOpen] = useState(false)

  useEffect(() => {
    document.documentElement.style.overflow = isOpen ? 'hidden' : ''
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [isOpen])

  const add = useCallback<CartContextValue['add']>((item, quantity = 1) => {
    const current = getSnapshot()
    const existing = current.find((i) => i.variantId === item.variantId)
    if (existing) {
      write(
        current.map((i) =>
          i.variantId === item.variantId
            ? { ...i, ...item, quantity: Math.min(i.quantity + quantity, item.maxQuantity, MAX_QTY) }
            : i,
        ),
      )
    } else if (current.length < MAX_LINES) {
      write([...current, { ...item, quantity: Math.min(quantity, item.maxQuantity, MAX_QTY) }])
    }
    setOpen(true)
  }, [])

  const setQuantity = useCallback((variantId: string, quantity: number) => {
    write(
      getSnapshot()
        .map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(Math.max(0, quantity), i.maxQuantity, MAX_QTY) } : i))
        .filter((i) => i.quantity > 0),
    )
  }, [])

  const remove = useCallback((variantId: string) => {
    write(getSnapshot().filter((i) => i.variantId !== variantId))
  }, [])

  const clear = useCallback(() => write([]), [])

  const syncFromServer = useCallback<CartContextValue['syncFromServer']>((lines) => {
    const prices = new Map(lines.map((l) => [l.variant_id, l.unit_price_cents]))
    const current = getSnapshot()
    if (current.some((i) => prices.has(i.variantId) && prices.get(i.variantId) !== i.priceCents)) {
      write(current.map((i) => (prices.has(i.variantId) ? { ...i, priceCents: prices.get(i.variantId)! } : i)))
    }
  }, [])

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: items.reduce((s, i) => s + i.quantity, 0),
      subtotalCents: items.reduce((s, i) => s + i.priceCents * i.quantity, 0),
      isOpen,
      open: () => setOpen(true),
      close: () => setOpen(false),
      add,
      setQuantity,
      remove,
      clear,
      syncFromServer,
    }),
    [items, isOpen, add, setQuantity, remove, clear, syncFromServer],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart fora do CartProvider')
  return ctx
}
