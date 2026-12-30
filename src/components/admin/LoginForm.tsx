'use client'

import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useActionState, useState } from 'react'
import { loginAction } from '@/app/admin/actions'

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null)
  // Controlado: o React limpa o formulário depois do envio, e o e-mail não precisa ser digitado de novo.
  const [email, setEmail] = useState('')
  const [show, setShow] = useState(false)
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="email" className="adm-label">E-mail</label>
        <input id="email" name="email" type="email" required autoComplete="username" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className="adm-input" />
      </div>
      <div>
        <label htmlFor="password" className="adm-label">Senha</label>
        <div className="relative">
          <input id="password" name="password" type={show ? 'text' : 'password'} required autoComplete="current-password" maxLength={200} className="adm-input pr-11" />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'} className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-lg p-2 text-neutral-500 hover:bg-neutral-100">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {state?.error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="adm-btn w-full">
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Entrando…
          </>
        ) : (
          'Entrar'
        )}
      </button>
    </form>
  )
}
