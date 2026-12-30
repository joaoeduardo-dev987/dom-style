import 'server-only'
import { headers } from 'next/headers'

type Bucket = { count: number; resetAt: number }

const store = new Map<string, Bucket>()
let lastSweep = Date.now()

function sweep(now: number) {
  if (now - lastSweep < 60_000) return
  lastSweep = now
  for (const [key, b] of store) if (b.resetAt <= now) store.delete(key)
  // Proteção contra crescimento ilimitado de memória
  if (store.size > 50_000) store.clear()
}

/**
 * Limitador de tentativas em memória (janela fixa).
 * Em produção com várias instâncias (ex.: serverless), troque por um
 * armazenamento compartilhado como Upstash Redis — veja o README.
 */
export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now()
  sweep(now)
  const b = store.get(key)
  if (!b || b.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfterSec: 0 }
  }
  b.count++
  if (b.count > limit) return { ok: false, retryAfterSec: Math.ceil((b.resetAt - now) / 1000) }
  return { ok: true, retryAfterSec: 0 }
}

export function resetRateLimit(key: string) {
  store.delete(key)
}

/** IP do cliente. Atrás de proxy/CDN confiável, o primeiro x-forwarded-for. */
export async function clientIp(): Promise<string> {
  const h = await headers()
  return ipFromHeaders(h)
}

export function ipFromHeaders(h: Headers): string {
  const xff = h.get('x-forwarded-for')
  const ip = (xff ? xff.split(',')[0] : h.get('x-real-ip'))?.trim()
  return ip && ip.length <= 64 ? ip : 'unknown'
}
