import 'server-only'
import { redirect } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { env } from '@/lib/env'
import { createAuthClient } from '@/lib/supabase/server'

export class SignupsEnabledError extends Error {
  constructor() {
    super('SIGNUPS_ENABLED')
  }
}

let signupCheck: { disabled: boolean; at: number } | null = null

/**
 * O /admin aceita qualquer usuário do Supabase Auth. Isso só é seguro se
 * ninguém puder se cadastrar sozinho. Confirmamos isso no próprio Supabase
 * (endpoint público /auth/v1/settings) e bloqueamos o painel caso o cadastro
 * público esteja ligado. Falha fechada: se não der para confirmar, bloqueia.
 */
export async function signupsAreDisabled(): Promise<boolean> {
  if (signupCheck && Date.now() - signupCheck.at < 60_000) return signupCheck.disabled
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = env()
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_ANON_KEY },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return false
    const data = (await res.json()) as { disable_signup?: unknown }
    const disabled = data.disable_signup === true
    signupCheck = { disabled, at: Date.now() }
    return disabled
  } catch {
    return false
  }
}

export function isAllowedAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false
  const list = env().adminEmails
  return list.length === 0 || list.includes(email.toLowerCase())
}

/**
 * Valida o usuário no servidor do Supabase (getUser verifica o token na API,
 * não apenas lê o cookie) e aplica todas as regras do painel.
 */
export async function getAdminUser(): Promise<User | null> {
  const supabase = await createAuthClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) return null
  const user = data.user
  if (user.banned_until && new Date(user.banned_until) > new Date()) return null
  if (!isAllowedAdminEmail(user.email)) return null
  if (!(await signupsAreDisabled())) throw new SignupsEnabledError()
  return user
}

/**
 * Use no início de TODA página, Server Action e Route Handler do /admin.
 * (O proxy.ts também redireciona, mas nunca é a única barreira.)
 */
export async function requireAdmin(): Promise<User> {
  let user: User | null
  try {
    user = await getAdminUser()
  } catch (e) {
    if (e instanceof SignupsEnabledError) redirect('/admin/login?erro=cadastro-aberto')
    throw e
  }
  if (!user) redirect('/admin/login')
  return user
}
