import type { Metadata } from 'next'
import Link from 'next/link'
import { Lock } from 'lucide-react'
import { CartProvider } from '@/components/cart/CartProvider'
import { Logo } from '@/components/store/Logo'
import { WhatsAppButton } from '@/components/store/WhatsAppButton'

export const metadata: Metadata = { robots: { index: false, follow: false } }

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 border-b border-dark-outline-variant bg-matte-black text-cream">
          <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between px-gutter-md md:px-gutter-lg">
            <Link href="/" aria-label="Dom Style — voltar para a loja">
              <Logo dark />
            </Link>
            <div className="flex items-center gap-gutter-xs text-gold">
              <Lock className="h-4 w-4" />
              <span className="font-label text-label-sm tracking-wider uppercase">
                <span className="hidden sm:inline">Compra 100% </span>Segura
              </span>
            </div>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
      <WhatsAppButton text="Olá! Preciso de ajuda com meu pedido na Dom Style." />
    </CartProvider>
  )
}
