import Link from 'next/link'
import { ExternalLink, LogOut } from 'lucide-react'
import { logoutAction } from '@/app/admin/actions'
import { AdminNav } from '@/components/admin/AdminNav'
import { requireAdmin } from '@/lib/auth'
import { env } from '@/lib/env'
import { createServiceClient } from '@/lib/supabase/server'

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin()
  const mock = env().PIX_PROVIDER === 'mock'
  const { count } = await createServiceClient().from('orders').select('id', { count: 'exact', head: true }).in('status', ['paid', 'preparing'])

  return (
    <div className="adm lg:flex">
      <aside className="border-b border-neutral-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex h-16 items-center justify-between px-4 lg:px-5">
          <Link href="/admin" className="flex flex-col leading-tight">
            <span className="font-headline text-xl tracking-widest text-neutral-900 uppercase">Dom Style</span>
            <span className="text-xs text-neutral-500">Painel da loja</span>
          </Link>
          <form action={logoutAction} className="lg:hidden">
            <button type="submit" className="flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm text-neutral-600 hover:bg-neutral-100">
              <LogOut className="h-4 w-4" /> Sair
            </button>
          </form>
        </div>
        <div className="px-3 pb-3 lg:flex-1 lg:px-3 lg:pt-2">
          <AdminNav pendingToShip={count ?? 0} />
        </div>
        <div className="hidden border-t border-neutral-200 p-4 lg:block">
          <Link href="/" target="_blank" className="mb-3 flex items-center gap-2 text-sm text-neutral-600 hover:text-neutral-900">
            <ExternalLink className="h-4 w-4" /> Ver a loja
          </Link>
          <p className="truncate text-xs text-neutral-500" title={user.email}>{user.email}</p>
          <form action={logoutAction}>
            <button type="submit" className="mt-2 flex items-center gap-2 text-sm font-medium text-neutral-700 hover:text-neutral-900">
              <LogOut className="h-4 w-4" /> Sair do painel
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {mock && (
          <p className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
            Modo de teste: os pagamentos são simulados. Antes de vender de verdade, configure o Mercado Pago.
          </p>
        )}
        <main className="mx-auto max-w-[1180px] px-4 py-6 md:px-8 md:py-10">{children}</main>
      </div>
    </div>
  )
}
