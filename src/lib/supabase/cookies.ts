import type { CookieOptions } from '@supabase/ssr'

/**
 * Endurece os cookies de sessão: como o navegador nunca usa o cliente do
 * Supabase, o token pode ser httpOnly (inacessível a qualquer script/XSS).
 */
export function hardenCookie(options: CookieOptions = {}): CookieOptions {
  return {
    ...options,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  }
}
