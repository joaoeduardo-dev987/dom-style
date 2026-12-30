import { CheckCircle2, XCircle } from 'lucide-react'
import { SettingsForm } from '@/components/admin/SettingsForm'
import { PageTitle, Panel } from '@/components/admin/ui'
import { requireAdmin } from '@/lib/auth'
import { env } from '@/lib/env'
import { createServiceClient } from '@/lib/supabase/server'
import type { StoreSettings } from '@/lib/types'

export const metadata = { title: 'Frete e Pix' }

export default async function SettingsPage() {
  await requireAdmin()
  const { data } = await createServiceClient().from('store_settings').select('*').eq('id', 1).single()
  const e = env()
  const token = e.MERCADOPAGO_ACCESS_TOKEN

  return (
    <>
      <PageTitle title="Frete e Pix" description="Valores cobrados de frete e o tempo que o cliente tem para pagar." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Panel title="Valores" className="lg:col-span-3">
          <SettingsForm settings={data as StoreSettings} />
        </Panel>
        <Panel title="Recebimento" description="Parte técnica. Se algo estiver em vermelho, chame quem configurou o site." className="lg:col-span-2">
          <ul className="space-y-3 text-sm">
            <Item ok={e.PIX_PROVIDER === 'mercadopago'} label={e.PIX_PROVIDER === 'mercadopago' ? 'Pix pelo Mercado Pago' : 'Pix em modo de teste'} />
            <Item ok={token.startsWith('APP_USR')} label={token.startsWith('APP_USR') ? 'Credencial de produção' : token.startsWith('TEST') ? 'Credencial de teste' : 'Sem credencial'} />
            <Item ok={!!e.MERCADOPAGO_WEBHOOK_SECRET} label={e.MERCADOPAGO_WEBHOOK_SECRET ? 'Confirmação automática ativa' : 'Confirmação automática não configurada'} />
            <Item ok={e.siteUrl.startsWith('https://')} label={e.siteUrl.startsWith('https://') ? 'Site com HTTPS' : 'Site sem HTTPS (normal no computador local)'} />
          </ul>
          <p className="mt-4 text-[13px] text-neutral-500">Chaves e senhas ficam só no servidor e nunca aparecem aqui.</p>
        </Panel>
      </div>
    </>
  )
}

function Item({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2">
      {ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <XCircle className="h-4 w-4 shrink-0 text-red-500" />}
      <span className={ok ? '' : 'text-red-700'}>{label}</span>
    </li>
  )
}
