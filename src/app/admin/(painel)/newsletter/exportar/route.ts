import { NextResponse } from 'next/server'
import { getAdminUser } from '@/lib/auth'
import { createServiceClient } from '@/lib/supabase/server'

// Evita "CSV injection" ao abrir no Excel/Sheets.
const cell = (v: string) => {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return `"${safe.replace(/"/g, '""')}"`
}

export async function GET() {
  const user = await getAdminUser().catch(() => null)
  if (!user) return new NextResponse('Não autorizado', { status: 401 })

  const { data, error } = await createServiceClient()
    .from('newsletter_subscribers')
    .select('email, created_at')
    .order('created_at', { ascending: false })
    .limit(100000)
  if (error) return new NextResponse('Erro', { status: 500 })

  const csv = ['email,cadastrado_em', ...((data ?? []) as { email: string; created_at: string }[]).map((r) => `${cell(r.email)},${cell(r.created_at)}`)].join('\r\n')
  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="newsletter-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
