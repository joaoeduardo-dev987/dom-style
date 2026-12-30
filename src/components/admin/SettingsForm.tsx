'use client'

import { CheckCircle2 } from 'lucide-react'
import { useActionState } from 'react'
import { saveSettingsAction } from '@/app/admin/actions'
import { centsToInput } from '@/lib/format'
import type { StoreSettings } from '@/lib/types'

export function SettingsForm({ settings }: { settings: StoreSettings }) {
  const [state, action, pending] = useActionState(saveSettingsAction, null)
  return (
    <form action={action} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Money id="sedex" label="Frete SEDEX (mais rápido)" value={centsToInput(settings.sedex_cents)} />
        <Money id="pac" label="Frete PAC (mais barato)" value={centsToInput(settings.pac_cents)} />
      </div>
      <div>
        <label htmlFor="pix_expiration_minutes" className="adm-label">Tempo para o cliente pagar o Pix</label>
        <div className="flex items-center gap-2">
          <input id="pix_expiration_minutes" name="pix_expiration_minutes" required inputMode="numeric" defaultValue={String(settings.pix_expiration_minutes)} className="adm-input w-28 tabular-nums" />
          <span className="text-sm text-neutral-600">minutos</span>
        </div>
        <p className="adm-hint">Depois desse tempo o Pix vence e as peças voltam para o estoque. Recomendado: 30.</p>
      </div>

      <div className="space-y-4 rounded-xl border border-neutral-200 p-4">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span>
            <span className="block font-medium">Retirada na loja</span>
            <span className="block text-sm text-neutral-500">O cliente pode escolher buscar o pedido, sem pagar frete.</span>
          </span>
          <input type="checkbox" name="pickup_enabled" defaultChecked={settings.pickup_enabled} className="peer sr-only" />
          <span className="relative h-7 w-12 shrink-0 rounded-full bg-neutral-300 transition peer-checked:bg-emerald-600 after:absolute after:top-1 after:left-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
        </label>
        <div>
          <label htmlFor="pickup_address" className="adm-label">Endereço da retirada</label>
          <textarea id="pickup_address" name="pickup_address" rows={2} maxLength={300} defaultValue={settings.pickup_address} placeholder="Ex.: Rua das Flores, 123 — Centro, São Paulo/SP" className="adm-input" />
          <p className="adm-hint">Aparece para o cliente no checkout e na página do pedido. Em branco, o local é combinado pelo WhatsApp.</p>
        </div>
        <div>
          <label htmlFor="pickup_instructions" className="adm-label">Dias e horários <span className="font-normal text-neutral-400">(opcional)</span></label>
          <textarea id="pickup_instructions" name="pickup_instructions" rows={2} maxLength={500} defaultValue={settings.pickup_instructions} placeholder="Ex.: Segunda a sábado, das 10h às 18h." className="adm-input" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="adm-btn">{pending ? 'Salvando…' : 'Salvar'}</button>
        {state?.error && <p role="alert" className="text-sm font-medium text-red-700">{state.error}</p>}
        {state?.ok && !pending && (
          <p role="status" className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> Salvo
          </p>
        )}
      </div>
    </form>
  )
}

function Money({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <div>
      <label htmlFor={id} className="adm-label">{label}</label>
      <div className="flex items-center rounded-xl border border-neutral-300 bg-white pl-3 focus-within:border-neutral-900">
        <span className="text-sm text-neutral-500">R$</span>
        <input id={id} name={id} required defaultValue={value} inputMode="decimal" className="min-h-11 w-full rounded-r-xl bg-transparent px-2 text-[15px] tabular-nums outline-none" />
      </div>
    </div>
  )
}
