'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Image as ImageIcon, Mail, Package, Settings, ShoppingBag, Star } from 'lucide-react'

export const ADMIN_NAV = [
  { href: '/admin', label: 'Início', icon: Home },
  { href: '/admin/pedidos', label: 'Pedidos', icon: ShoppingBag },
  { href: '/admin/produtos', label: 'Produtos', icon: Package },
  { href: '/admin/banners', label: 'Banners', icon: ImageIcon },
  { href: '/admin/avaliacoes', label: 'Avaliações', icon: Star },
  { href: '/admin/newsletter', label: 'E-mails cadastrados', icon: Mail },
  { href: '/admin/configuracoes', label: 'Frete e Pix', icon: Settings },
]

export function AdminNav({ pendingToShip }: { pendingToShip: number }) {
  const path = usePathname()
  return (
    <nav aria-label="Menu do painel" className="scrollbar-none flex gap-1 overflow-x-auto lg:flex-col">
      {ADMIN_NAV.map(({ href, label, icon: Icon }) => {
        const active = href === '/admin' ? path === '/admin' : path.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-[15px] transition ${
              active ? 'bg-neutral-900 font-medium text-white' : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
            }`}
          >
            <Icon className="h-[18px] w-[18px]" />
            <span className="whitespace-nowrap">{label}</span>
            {href === '/admin/pedidos' && pendingToShip > 0 && (
              <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${active ? 'bg-white text-neutral-900' : 'bg-amber-100 text-amber-800'}`}>
                {pendingToShip}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
