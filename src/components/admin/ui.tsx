import type { OrderStatus } from '@/lib/types'
import { STATUS_LABEL } from '@/lib/types'

export function PageTitle({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8">
      <div>
        <h1 className="adm-title">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[15px] text-neutral-500">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  pending: 'bg-amber-50 text-amber-800',
  paid: 'bg-emerald-50 text-emerald-800',
  preparing: 'bg-sky-50 text-sky-800',
  shipped: 'bg-violet-50 text-violet-800',
  delivered: 'bg-neutral-100 text-neutral-700',
  cancelled: 'bg-red-50 text-red-700',
  expired: 'bg-neutral-100 text-neutral-500',
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`adm-pill ${STATUS_STYLE[status]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  )
}

export function Panel({ title, description, children, className = '' }: { title?: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`adm-card p-5 md:p-6 ${className}`}>
      {title && (
        <div className="mb-4">
          <h2 className="adm-h2">{title}</h2>
          {description && <p className="adm-muted mt-0.5">{description}</p>}
        </div>
      )}
      {children}
    </section>
  )
}

export function Stat({ label, value, hint, tone = 'neutral' }: { label: string; value: string; hint?: string; tone?: 'neutral' | 'green' | 'amber' }) {
  const toneCls = tone === 'green' ? 'text-emerald-700' : tone === 'amber' ? 'text-amber-700' : 'text-neutral-900'
  return (
    <div className="adm-card p-5">
      <p className="text-sm text-neutral-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${toneCls}`}>{value}</p>
      {hint && <p className="mt-0.5 text-[13px] text-neutral-500">{hint}</p>}
    </div>
  )
}

export function Empty({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <p className="text-base font-medium text-neutral-800">{title}</p>
      {text && <p className="max-w-sm text-sm text-neutral-500">{text}</p>}
      {children && <div className="mt-2">{children}</div>}
    </div>
  )
}
