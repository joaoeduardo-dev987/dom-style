import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { env } from '@/lib/env'
import { hardenCookie } from '@/lib/supabase/cookies'

/**
 * Cliente com a sessão do usuário (cookies). Usado apenas para autenticação
 * do /admin. O navegador nunca fala diretamente com o Supabase.
 */
export async function createAuthClient(): Promise<SupabaseClient> {
  const cookieStore = await cookies()
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = env()
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) {
            cookieStore.set(name, value, hardenCookie(options))
          }
        } catch {
          // Chamado a partir de um Server Component: o proxy.ts renova a sessão.
        }
      },
    },
  })
}

let publicClient: SupabaseClient | null = null

/** Cliente sem sessão, limitado pelo RLS: só lê o catálogo ativo. */
export function createPublicClient(): SupabaseClient {
  if (publicClient) return publicClient
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = env()
  publicClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  })
  return publicClient
}

let serviceClient: SupabaseClient | null = null

/**
 * Cliente service_role (ignora RLS). SOMENTE no servidor, e só depois de:
 *  - validar a entrada (checkout/webhook), ou
 *  - verificar o admin com requireAdmin().
 */
export function createServiceClient(): SupabaseClient {
  if (serviceClient) return serviceClient
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = env()
  serviceClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  })
  return serviceClient
}
