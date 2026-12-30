import { redirect } from 'next/navigation'
import { Lock } from 'lucide-react'
import { LoginForm } from '@/components/admin/LoginForm'
import { getAdminUser, SignupsEnabledError } from '@/lib/auth'

export const metadata = { title: 'Entrar' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams
  let signupsOpen = erro === 'cadastro-aberto'
  try {
    if (await getAdminUser()) redirect('/admin')
  } catch (e) {
    if (e instanceof SignupsEnabledError) signupsOpen = true
    else throw e
  }

  return (
    <div className="adm flex flex-col items-center justify-center px-4 py-16">
      <div className="mb-8 flex flex-col items-center gap-1">
        <span className="font-headline text-3xl tracking-widest text-neutral-900 uppercase">Dom Style</span>
        <span className="text-sm text-neutral-500">Painel da loja</span>
      </div>
      <div className="adm-card w-full max-w-sm p-6 md:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-900 text-white">
            <Lock className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-semibold">Entrar no painel</h1>
            <p className="text-sm text-neutral-500">Use o e-mail e a senha da equipe.</p>
          </div>
        </div>
        {signupsOpen ? (
          <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p className="font-semibold">Painel bloqueado por segurança.</p>
            <p>
              O cadastro público de usuários está ligado no Supabase, então qualquer pessoa poderia criar uma conta. Desligue em:
              Supabase &gt; Authentication &gt; Sign In / Providers &gt; desmarque &quot;Allow new users to sign up&quot;. Depois
              recarregue esta página (pode levar até 1 minuto).
            </p>
          </div>
        ) : (
          <LoginForm />
        )}
      </div>
      <p className="mt-6 max-w-sm text-center text-[13px] text-neutral-500">Acesso só para quem foi cadastrado pela equipe.</p>
    </div>
  )
}
