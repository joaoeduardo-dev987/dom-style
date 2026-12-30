import { Download } from 'lucide-react'
import { Empty, PageTitle, Panel } from '@/components/admin/ui'
import { requireAdmin } from '@/lib/auth'
import { formatDateTime } from '@/lib/format'
import { createServiceClient } from '@/lib/supabase/server'

export const metadata = { title: 'E-mails cadastrados' }

export default async function NewsletterPage() {
  await requireAdmin()
  const { data, count } = await createServiceClient()
    .from('newsletter_subscribers')
    .select('email, created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .limit(500)
  const rows = (data ?? []) as { email: string; created_at: string }[]

  return (
    <>
      <PageTitle title="E-mails cadastrados" description={`${count ?? 0} pessoas pediram para receber novidades da loja.`}>
        <a href="/admin/newsletter/exportar" className="adm-btn">
          <Download className="h-4 w-4" /> Baixar planilha
        </a>
      </PageTitle>
      <Panel className="p-2! md:p-2!">
        {rows.length === 0 ? (
          <Empty title="Ninguém se cadastrou ainda" text="O formulário fica no fim da página inicial da loja." />
        ) : (
          <ul className="divide-y divide-neutral-100">
            {rows.map((r) => (
              <li key={r.email} className="flex items-center justify-between gap-4 px-3 py-3">
                <span className="min-w-0 break-all">{r.email}</span>
                <span className="shrink-0 text-[13px] text-neutral-500">{formatDateTime(r.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  )
}
