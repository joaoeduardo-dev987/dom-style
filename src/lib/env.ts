import 'server-only'
import { z } from 'zod'

const isProd = process.env.NODE_ENV === 'production'

const schema = z
  .object({
    NEXT_PUBLIC_SITE_URL: z.url(),
    SUPABASE_URL: z.url(),
    SUPABASE_ANON_KEY: z.string().min(20),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
    ADMIN_EMAILS: z.string().optional().default(''),
    PIX_PROVIDER: z.enum(['mercadopago', 'mock']).default('mock'),
    MERCADOPAGO_ACCESS_TOKEN: z.string().optional().default(''),
    MERCADOPAGO_WEBHOOK_SECRET: z.string().optional().default(''),
  })
  .superRefine((env, ctx) => {
    if (env.SUPABASE_ANON_KEY === env.SUPABASE_SERVICE_ROLE_KEY) {
      ctx.addIssue({ code: 'custom', message: 'SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY não podem ser iguais.' })
    }
    if (env.PIX_PROVIDER === 'mercadopago' && env.MERCADOPAGO_ACCESS_TOKEN.length < 20) {
      ctx.addIssue({ code: 'custom', message: 'MERCADOPAGO_ACCESS_TOKEN é obrigatório com PIX_PROVIDER=mercadopago.' })
    }
    if (isProd) {
      if (env.PIX_PROVIDER === 'mock') {
        ctx.addIssue({ code: 'custom', message: 'PIX_PROVIDER=mock é proibido em produção.' })
      }
      if (env.PIX_PROVIDER === 'mercadopago' && env.MERCADOPAGO_WEBHOOK_SECRET.length < 16) {
        ctx.addIssue({ code: 'custom', message: 'MERCADOPAGO_WEBHOOK_SECRET é obrigatório em produção.' })
      }
      if (!env.NEXT_PUBLIC_SITE_URL.startsWith('https://') && !/^http:\/\/localhost(:\d+)?$/.test(env.NEXT_PUBLIC_SITE_URL)) {
        ctx.addIssue({ code: 'custom', message: 'NEXT_PUBLIC_SITE_URL deve usar https:// em produção.' })
      }
    }
  })

type Env = z.infer<typeof schema> & { adminEmails: string[]; siteUrl: string }

let cached: Env | null = null

/** Variáveis de ambiente do servidor, validadas na primeira leitura. */
export function env(): Env {
  if (cached) return cached
  const parsed = schema.safeParse(process.env)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.') || 'env'}: ${i.message}`).join('\n')
    throw new Error(`Configuração inválida (.env.local):\n${issues}`)
  }
  cached = {
    ...parsed.data,
    siteUrl: parsed.data.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, ''),
    adminEmails: parsed.data.ADMIN_EMAILS.split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  }
  return cached
}
