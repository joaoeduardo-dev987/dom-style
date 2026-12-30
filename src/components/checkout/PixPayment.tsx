'use client'

import { useRouter } from 'next/navigation'
import { Check, Copy, QrCode } from 'lucide-react'
import { useEffect, useState, useTransition } from 'react'
import { simulateMockPaymentAction } from '@/app/actions/dev'
import { formatBRL } from '@/lib/format'

export function PixPayment({
  token,
  qrDataUrl,
  code,
  totalCents,
  expiresAt,
  devMock,
}: {
  token: string
  qrDataUrl: string
  code: string
  totalCents: number
  expiresAt: string
  devMock: boolean
}) {
  const router = useRouter()
  const [copied, setCopied] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [simulating, startSim] = useTransition()
  const expires = new Date(expiresAt).getTime()
  const remaining = Math.max(0, expires - now)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  // Consulta o status a cada 5 s; quando muda, recarrega a página do servidor.
  useEffect(() => {
    let stop = false
    let delay = 5000
    const tick = async () => {
      if (stop) return
      try {
        const res = await fetch(`/api/pedidos/${token}/status`, { cache: 'no-store' })
        if (res.ok) {
          const { status } = (await res.json()) as { status: string }
          if (status !== 'pending') {
            router.refresh()
            return
          }
          delay = 5000
        } else if (res.status === 429) {
          delay = 15000
        }
      } catch {
        delay = 10000
      }
      if (!stop) timer = setTimeout(tick, document.hidden ? 15000 : delay)
    }
    let timer = setTimeout(tick, delay)
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [token, router])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      const el = document.getElementById('pix-code') as HTMLTextAreaElement | null
      el?.select()
      document.execCommand?.('copy')
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const mm = String(Math.floor(remaining / 60000)).padStart(2, '0')
  const ss = String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0')

  return (
    <section className="card space-y-gutter-md border-gold p-gutter-md sm:p-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <QrCode className="h-6 w-6 text-gold-dark" />
          <h2 className="font-headline text-headline-md uppercase">Pague com Pix</h2>
        </div>
        <span className="font-headline text-headline-md tabular-nums">{formatBRL(totalCents)}</span>
      </div>

      {remaining > 0 ? (
        <p className="font-body text-body-md">
          O código expira em <strong className="font-label tabular-nums">{mm}:{ss}</strong>. Os itens ficam reservados até lá.
        </p>
      ) : (
        <p className="font-body text-body-md text-error">O prazo do Pix terminou. Atualizando...</p>
      )}

      <div className="grid grid-cols-1 items-center gap-gutter-lg sm:grid-cols-[220px_1fr]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qrDataUrl} alt="QR Code Pix para pagamento" width={220} height={220} className="mx-auto h-[220px] w-[220px] border border-outline-variant bg-white p-gutter-xs" />
        <ol className="space-y-gutter-xs font-body text-body-md text-on-surface-variant">
          <li>1. Abra o app do seu banco e escolha <strong className="text-on-surface">Pix</strong>.</li>
          <li>2. Escaneie o QR Code ou use o <strong className="text-on-surface">Pix Copia e Cola</strong>.</li>
          <li>3. Confira o valor e o recebedor e confirme.</li>
          <li>4. Esta página atualiza sozinha quando o pagamento for aprovado.</li>
        </ol>
      </div>

      <div>
        <label htmlFor="pix-code" className="label">Pix Copia e Cola</label>
        <textarea id="pix-code" readOnly value={code} rows={3} onFocus={(e) => e.currentTarget.select()} className="input min-h-0 resize-none py-gutter-sm font-mono text-body-sm break-all" />
        <button type="button" onClick={copy} className="btn-primary mt-gutter-sm w-full">
          {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
          {copied ? 'Código copiado!' : 'Copiar código Pix'}
        </button>
      </div>

      <p className="flex items-center gap-gutter-xs font-label text-label-sm text-on-surface-variant uppercase">
        <span className="h-2 w-2 animate-pulse rounded-full bg-gold" /> Aguardando pagamento...
      </p>

      {devMock && (
        <div className="space-y-gutter-xs border border-dashed border-error p-gutter-sm">
          <p className="font-body text-body-sm text-error">
            Modo de teste (PIX_PROVIDER=mock). Este código não é pagável. O botão abaixo só existe fora de produção.
          </p>
          <button
            type="button"
            disabled={simulating}
            onClick={() =>
              startSim(async () => {
                await simulateMockPaymentAction(token)
                router.refresh()
              })
            }
            className="btn-outline min-h-10 w-full border-error text-error"
          >
            {simulating ? 'Simulando...' : 'Simular pagamento aprovado'}
          </button>
        </div>
      )}
    </section>
  )
}
