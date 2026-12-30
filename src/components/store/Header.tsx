'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, Menu, Search, ShoppingBag, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useCart } from '@/components/cart/CartProvider'
import { Logo } from '@/components/store/Logo'

type Cat = { slug: string; name: string }

export function Header({ categories }: { categories: Cat[] }) {
  const { count, open } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const router = useRouter()
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus()
  }, [searchOpen])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    document.documentElement.style.overflow = menuOpen ? 'hidden' : ''
  }, [menuOpen])

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface">
        <div className="mx-auto grid h-16 max-w-[1360px] grid-cols-[1fr_auto_1fr] items-center px-gutter-md md:px-gutter-lg">
          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menu de categorias"
              aria-expanded={menuOpen}
              className="inline-flex h-12 items-center gap-gutter-xs px-gutter-xs hover:bg-surface-high md:px-gutter-sm"
            >
              <Menu className="h-6 w-6" />
              <span className="hidden font-label text-label-md tracking-wider uppercase md:inline">Menu</span>
            </button>
            <nav aria-label="Navegação rápida" className="hidden items-center gap-gutter-md xl:flex">
              <Link href="/loja?ordem=lancamentos" className="font-label text-label-md text-gold-dark uppercase hover:underline">
                Novidades
              </Link>
              <Link href="/loja?categoria=camisetas" className="font-label text-label-md uppercase hover:underline">
                Camisetas
              </Link>
              <Link href="/loja?categoria=combos" className="font-label text-label-md uppercase hover:underline">
                Combos
              </Link>
              <Link href="/loja?sale=1" className="font-label text-label-md text-error uppercase hover:underline">
                Sale
              </Link>
            </nav>
          </div>

          <Link href="/" aria-label="Dom Style — página inicial" className="justify-self-center">
            <Logo size="lg" />
          </Link>

          <div className="flex items-center gap-gutter-xs justify-self-end">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Buscar produtos"
              aria-expanded={searchOpen}
              className="inline-flex h-12 w-12 items-center justify-center hover:bg-surface-high"
            >
              <Search className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={open}
              aria-label={`Abrir sacola com ${count} ${count === 1 ? 'item' : 'itens'}`}
              className="relative inline-flex h-12 w-12 items-center justify-center hover:bg-surface-high"
            >
              <ShoppingBag className="h-5 w-5" />
              {count > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-gutter-xs font-label text-label-sm text-matte-black tabular-nums"
                >
                  {count}
                </span>
              )}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-outline-variant bg-surface-low">
            <form
              role="search"
              className="mx-auto flex max-w-[720px] gap-gutter-xs px-gutter-md py-gutter-sm"
              onSubmit={(e) => {
                e.preventDefault()
                const q = String(new FormData(e.currentTarget).get('q') ?? '').trim().slice(0, 60)
                setSearchOpen(false)
                router.push(q ? `/loja?q=${encodeURIComponent(q)}` : '/loja')
              }}
            >
              <input ref={searchRef} name="q" type="search" maxLength={60} placeholder="Buscar camisetas, polos, tênis..." aria-label="Buscar" className="input bg-surface-lowest" />
              <button type="submit" className="btn-primary min-h-12 shrink-0 px-gutter-md">
                Buscar
              </button>
            </form>
          </div>
        )}
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-50 flex bg-matte-black/70" onClick={() => setMenuOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu de categorias"
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-md flex-col overflow-y-auto border-r border-dark-outline-variant bg-matte-black text-cream"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-dark-outline-variant px-gutter-lg">
              <Logo dark />
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Fechar menu" className="flex h-12 w-12 items-center justify-center hover:text-gold">
                <X className="h-6 w-6" />
              </button>
            </div>
            <nav aria-label="Categorias" className="flex flex-1 flex-col divide-y divide-dark-outline-variant px-gutter-lg py-gutter-lg">
              <MenuLink href="/loja?ordem=lancamentos" onClick={() => setMenuOpen(false)} className="text-gold">
                Novidades
              </MenuLink>
              {categories.map((c) => (
                <MenuLink
                  key={c.slug}
                  href={`/loja?categoria=${c.slug}`}
                  onClick={() => setMenuOpen(false)}
                  className={c.slug === 'combos' ? 'text-gold' : ''}
                >
                  {c.name}
                </MenuLink>
              ))}
              <MenuLink href="/loja?sale=1" onClick={() => setMenuOpen(false)} className="text-error-light">
                Sale
              </MenuLink>
              <MenuLink href="/loja" onClick={() => setMenuOpen(false)} className="underline">
                Ver tudo
              </MenuLink>
            </nav>
          </div>
        </div>
      )}
    </>
  )
}

function MenuLink({ href, children, className = '', onClick }: { href: string; children: React.ReactNode; className?: string; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} className={`flex min-h-12 items-center justify-between py-gutter-xs font-headline text-headline-md uppercase hover:text-gold ${className}`}>
      <span>{children}</span>
      <ChevronRight className="h-5 w-5" />
    </Link>
  )
}
