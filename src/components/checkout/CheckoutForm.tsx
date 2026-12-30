'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, ChevronRight, LoaderCircle, Lock, MapPin, QrCode, ShieldCheck, ShoppingBag, Store, Truck } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from 'react'
import { useCart } from '@/components/cart/CartProvider'
import { placeOrderAction, quoteCartAction } from '@/app/actions/store'
import { formatBRL, onlyDigits } from '@/lib/format'
import { SHIPPING_LABEL, type Quote, type ShippingMethod } from '@/lib/types'
import { addressSchema, checkoutSchema, UFS } from '@/lib/validation'

type Fields = {
  name: string
  email: string
  phone: string
  cpf: string
  cep: string
  street: string
  number: string
  complement: string
  district: string
  city: string
  state: string
}

const EMPTY: Fields = {
  name: '',
  email: '',
  phone: '',
  cpf: '',
  cep: '',
  street: '',
  number: '',
  complement: '',
  district: '',
  city: '',
  state: '',
}

const maskPhone = (v: string) => {
  const d = onlyDigits(v).slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}
const maskCpf = (v: string) =>
  onlyDigits(v)
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
const maskCep = (v: string) =>
  onlyDigits(v)
    .slice(0, 8)
    .replace(/(\d{5})(\d)/, '$1-$2')

const useMounted = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

export type PickupInfo = {
  enabled: boolean
  address: string
  instructions: string
}

export function CheckoutForm({
  sedexCents,
  pacCents,
  freeShippingMinCents,
  pickup,
}: {
  sedexCents: number
  pacCents: number
  freeShippingMinCents: number | null
  pickup: PickupInfo
}) {
  const mounted = useMounted()
  const router = useRouter()
  const { items, clear, remove } = useCart()
  const [fields, setFields] = useState<Fields>(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<keyof Fields | 'form', string>>>({})
  const [shipping, setShipping] = useState<ShippingMethod>('sedex')
  // Lembra SEDEX/PAC escolhido, para voltar a ele se o cliente desistir da retirada.
  const [lastDelivery, setLastDelivery] = useState<'sedex' | 'pac'>('sedex')
  const isPickup = shipping === 'retirada'
  const chooseDelivery = (m: 'sedex' | 'pac') => {
    setShipping(m)
    setLastDelivery(m)
  }
  const [quote, setQuote] = useState<Quote | null>(null)
  const [quoteError, setQuoteError] = useState<string | null>(null)
  const [quoting, startQuote] = useTransition()
  const [submitting, setSubmitting] = useState(false)
  const [cepLoading, setCepLoading] = useState(false)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const numberRef = useRef<HTMLInputElement>(null)
  const website = useRef<HTMLInputElement>(null)

  const cartItems = items.map((i) => ({
    variantId: i.variantId,
    quantity: i.quantity,
  }))
  const signature = cartItems.map((i) => `${i.variantId}:${i.quantity}`).join('|')

  useEffect(() => {
    if (!mounted || cartItems.length === 0) return
    let cancelled = false
    startQuote(async () => {
      const res = await quoteCartAction({ items: cartItems, shipping })
      if (cancelled) return
      if (!res.ok) {
        setQuote(null)
        setQuoteError(res.message)
        return
      }
      setQuoteError(null)
      setQuote(res.quote)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, signature, shipping])

  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    let v = e.target.value
    if (k === 'phone') v = maskPhone(v)
    if (k === 'cpf') v = maskCpf(v)
    if (k === 'cep') v = maskCep(v)
    setFields((f) => ({ ...f, [k]: v }))
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }))
  }

  const lookupCep = async () => {
    const cep = onlyDigits(fields.cep)
    if (cep.length !== 8) {
      setErrors((e) => ({ ...e, cep: 'CEP inválido.' }))
      return
    }
    setCepLoading(true)
    try {
      const res = await fetch(`/api/cep/${cep}`, { cache: 'no-store' })
      const data = (await res.json()) as {
        street?: string
        district?: string
        city?: string
        state?: string
        error?: string
      }
      if (!res.ok) {
        setErrors((e) => ({ ...e, cep: data.error ?? 'CEP não encontrado.' }))
        return
      }
      setFields((f) => ({
        ...f,
        street: data.street || f.street,
        district: data.district || f.district,
        city: data.city || f.city,
        state: data.state || f.state,
      }))
      setErrors((e) => ({
        ...e,
        cep: undefined,
        street: undefined,
        district: undefined,
        city: undefined,
        state: undefined,
      }))
      numberRef.current?.focus()
    } catch {
      setErrors((e) => ({
        ...e,
        cep: 'Não foi possível buscar o CEP. Preencha manualmente.',
      }))
    } finally {
      setCepLoading(false)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    const payload = {
      ...fields,
      shipping,
      items: cartItems,
      website: website.current?.value ?? '',
    }
    const parsed = checkoutSchema.safeParse(payload)
    // Endereço só é exigido na entrega.
    const addr = isPickup ? null : addressSchema.safeParse(payload)
    const issues = [...(parsed.success ? [] : parsed.error.issues), ...(addr && !addr.success ? addr.error.issues : [])]
    if (issues.length) {
      const errs: Partial<Record<keyof Fields | 'form', string>> = {}
      for (const issue of issues) {
        const key = issue.path[0] as keyof Fields
        if (key && key in EMPTY && !errs[key]) errs[key] = issue.message
      }
      if (!Object.keys(errs).length) errs.form = issues[0]?.message ?? 'Revise os dados.'
      setErrors(errs)
      const first = Object.keys(errs)[0]
      document.getElementById(`f-${first}`)?.focus()
      return
    }
    setSubmitting(true)
    setErrors({})
    try {
      const res = await placeOrderAction(payload)
      if (res.ok) {
        clear()
        router.replace(`/pedido/${res.token}`)
        return
      }
      if (res.variantId) remove(res.variantId)
      setErrors({ form: res.message })
      setSubmitting(false)
    } catch {
      setErrors({
        form: 'Falha de conexão. Verifique sua internet e tente novamente.',
      })
      setSubmitting(false)
    }
  }

  if (!mounted) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoaderCircle className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (items.length === 0 && !submitting) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-gutter-md px-gutter-md text-center">
        <ShoppingBag className="h-10 w-10" />
        <h1 className="font-headline text-headline-md uppercase">Sua sacola está vazia</h1>
        <Link href="/loja" className="btn-primary">
          Ver produtos
        </Link>
      </div>
    )
  }

  const total = quote?.total_cents ?? null
  const merch = quote ? quote.subtotal_cents - quote.coupon_discount_cents : items.reduce((t, i) => t + i.priceCents * i.quantity, 0)
  const pacFree = freeShippingMinCents != null && merch >= freeShippingMinCents
  const itemCount = items.reduce((s, i) => s + i.quantity, 0)

  const summary = (
    <div className="card space-y-gutter-md p-gutter-lg">
      <h2 className="border-b border-outline-variant pb-gutter-sm font-headline text-headline-md uppercase">Resumo do pedido</h2>
      <div className="space-y-gutter-sm">
        {items.map((i) => {
          const line = quote?.lines.find((l) => l.variant_id === i.variantId)
          return (
            <div key={i.variantId} className="flex items-center gap-gutter-sm">
              <div className="relative h-16 w-14 shrink-0 overflow-hidden bg-surface-container">
                {i.image && <Image src={i.image} alt={i.name} fill sizes="56px" className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-headline text-label-lg uppercase">{i.name}</p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {i.color} · Tam {i.size} · Qtd {i.quantity}
                </p>
              </div>
              <span className="font-label text-label-lg tabular-nums">{formatBRL(line?.line_total_cents ?? i.priceCents * i.quantity)}</span>
            </div>
          )
        })}
      </div>

      <div className={`space-y-gutter-xs border-t border-outline-variant pt-gutter-sm font-body text-body-md transition-opacity ${quoting ? 'opacity-50' : ''}`}>
        {quote ? (
          <>
            <Row label="Subtotal" value={formatBRL(quote.subtotal_cents)} />
            {quote.coupon_discount_cents > 0 && <Row label={`Cupom ${quote.coupon_code}`} value={`-${formatBRL(quote.coupon_discount_cents)}`} accent />}
            <Row label={isPickup ? 'Retirada na loja' : `Frete (${SHIPPING_LABEL[shipping]})`} value={quote.shipping_cents === 0 ? 'Grátis' : formatBRL(quote.shipping_cents)} />
            {quote.pix_discount_cents > 0 && <Row label="Desconto Pix" value={`-${formatBRL(quote.pix_discount_cents)}`} accent />}
            <div className="flex items-baseline justify-between border-t border-outline-variant pt-gutter-sm">
              <span className="font-headline text-headline-sm uppercase">Total a pagar</span>
              <span className="font-headline text-headline-mobile tabular-nums">{formatBRL(quote.total_cents)}</span>
            </div>
          </>
        ) : quoteError ? (
          <p className="text-error">{quoteError}</p>
        ) : (
          <p className="text-on-surface-variant">Calculando...</p>
        )}
      </div>

      <button type="submit" form="checkout-form" disabled={submitting || !quote || quoting} className="btn-primary hidden w-full font-headline text-headline-sm lg:flex">
        {submitting ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Lock className="h-5 w-5" />}
        <span>{submitting ? 'Gerando Pix...' : `Pagar agora${total ? ` — ${formatBRL(total)}` : ''}`}</span>
      </button>

      <div className="flex items-center gap-gutter-sm border border-outline-variant bg-surface-low p-gutter-sm">
        <ShieldCheck className="h-6 w-6 shrink-0 text-success" />
        <p className="font-body text-body-sm text-on-surface-variant">
          <strong className="text-on-surface uppercase">Compra 100% segura</strong> · Ambiente criptografado. Você paga direto no app do seu banco.
        </p>
      </div>
    </div>
  )

  return (
    <>
      <nav aria-label="Etapas do checkout" className="border-b border-outline-variant bg-surface-low">
        <ol className="mx-auto flex max-w-[1180px] items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm md:gap-gutter-lg">
          {['Contato', 'Entrega', 'Pagamento'].map((s, i) => (
            <li key={s} className="flex items-center gap-gutter-xs">
              {i > 0 && <ChevronRight className="mr-gutter-xs h-4 w-4 text-outline" />}
              <span className={`flex h-6 w-6 items-center justify-center font-label text-label-sm ${i === 2 ? 'bg-gold text-matte-black' : 'bg-matte-black text-cream'}`}>
                {i + 1}
              </span>
              <span className="font-label text-label-md uppercase">{s}</span>
            </li>
          ))}
        </ol>
      </nav>

      {/* Resumo recolhível no celular */}
      <div className="border-b border-outline-variant bg-surface-high lg:hidden">
        <button
          type="button"
          onClick={() => setSummaryOpen((v) => !v)}
          aria-expanded={summaryOpen}
          className="mx-auto flex min-h-12 w-full max-w-[1180px] items-center justify-between px-gutter-md"
        >
          <span className="flex items-center gap-gutter-xs font-label text-label-md uppercase">
            <ShoppingBag className="h-4 w-4" /> Resumo ({itemCount} {itemCount === 1 ? 'item' : 'itens'})
            <ChevronDown className={`h-4 w-4 transition-transform ${summaryOpen ? 'rotate-180' : ''}`} />
          </span>
          {total != null && <span className="font-headline text-headline-sm tabular-nums">{formatBRL(total)}</span>}
        </button>
      </div>
      {summaryOpen && <div className="px-gutter-md pt-gutter-md lg:hidden">{summary}</div>}

      <div className="mx-auto grid w-full max-w-[1180px] grid-cols-1 items-start gap-gutter-lg px-gutter-md py-gutter-lg md:px-gutter-lg lg:grid-cols-12 lg:gap-gutter-xl lg:py-gutter-xl">
        <form id="checkout-form" onSubmit={submit} noValidate className="space-y-gutter-lg lg:col-span-7 lg:space-y-gutter-xl">
          <input ref={website} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

          <Section title="1. Seus dados" tag="Obrigatório">
            <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
              <Field id="name" label="Nome completo" error={errors.name} className="sm:col-span-2">
                <input
                  id="f-name"
                  value={fields.name}
                  onChange={set('name')}
                  autoComplete="name"
                  maxLength={120}
                  placeholder="Ex: Lucas Almeida"
                  className={`input ${errors.name ? 'input-error' : ''}`}
                />
              </Field>
              <Field id="email" label="E-mail para rastreio" error={errors.email} className="sm:col-span-2">
                <input
                  id="f-email"
                  type="email"
                  inputMode="email"
                  value={fields.email}
                  onChange={set('email')}
                  autoComplete="email"
                  maxLength={254}
                  placeholder="lucas@email.com"
                  className={`input ${errors.email ? 'input-error' : ''}`}
                />
              </Field>
              <Field id="phone" label="WhatsApp / Celular" error={errors.phone}>
                <input
                  id="f-phone"
                  type="tel"
                  inputMode="tel"
                  value={fields.phone}
                  onChange={set('phone')}
                  autoComplete="tel-national"
                  placeholder="(11) 99999-9999"
                  className={`input ${errors.phone ? 'input-error' : ''}`}
                />
              </Field>
              <Field id="cpf" label="CPF (nota fiscal)" error={errors.cpf}>
                <input
                  id="f-cpf"
                  inputMode="numeric"
                  value={fields.cpf}
                  onChange={set('cpf')}
                  autoComplete="off"
                  placeholder="000.000.000-00"
                  className={`input ${errors.cpf ? 'input-error' : ''}`}
                />
              </Field>
            </div>
          </Section>

          <Section title={pickup.enabled ? '2. Entrega ou retirada' : '2. Endereço de entrega'} tag={isPickup ? 'Grátis' : 'Todo o Brasil'}>
            {pickup.enabled && (
              <fieldset className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
                <legend className="label sm:col-span-2">Como você quer receber?</legend>
                <ModeOption
                  checked={!isPickup}
                  onChange={() => setShipping(lastDelivery)}
                  icon={<Truck className="h-5 w-5" />}
                  title="Receber em casa"
                  desc="Correios para todo o Brasil"
                />
                <ModeOption checked={isPickup} onChange={() => setShipping('retirada')} icon={<Store className="h-5 w-5" />} title="Retirar na loja" desc="Grátis · sem frete" />
              </fieldset>
            )}

            {isPickup ? (
              <div className="space-y-gutter-xs border border-outline-variant bg-surface-low p-gutter-md">
                <p className="flex items-center gap-gutter-xs font-label text-label-md uppercase">
                  <MapPin className="h-4 w-4" /> Local de retirada
                </p>
                <p className="font-body text-body-md whitespace-pre-line">
                  {pickup.address || 'Combinamos o local e o horário pelo WhatsApp logo após a confirmação do pagamento.'}
                </p>
                {pickup.instructions && <p className="font-body text-body-sm whitespace-pre-line text-on-surface-variant">{pickup.instructions}</p>}
                <p className="font-body text-body-sm text-on-surface-variant">Avisamos pelo WhatsApp quando o pedido estiver pronto. Leve um documento com foto.</p>
              </div>
            ) : (
              <>
                <Field id="cep" label="CEP" error={errors.cep}>
                  <div className="flex max-w-sm gap-gutter-xs">
                    <input
                      id="f-cep"
                      inputMode="numeric"
                      value={fields.cep}
                      onChange={set('cep')}
                      onBlur={() => onlyDigits(fields.cep).length === 8 && !fields.street && lookupCep()}
                      autoComplete="postal-code"
                      placeholder="01310-100"
                      className={`input ${errors.cep ? 'input-error' : ''}`}
                    />
                    <button
                      type="button"
                      onClick={lookupCep}
                      disabled={cepLoading}
                      className="min-h-12 shrink-0 bg-matte-black px-gutter-md font-label text-label-md tracking-wider text-cream uppercase disabled:opacity-60"
                    >
                      {cepLoading ? 'Buscando...' : 'Buscar CEP'}
                    </button>
                  </div>
                </Field>
                <div className="grid grid-cols-6 gap-gutter-md">
                  <Field id="street" label="Rua / Avenida" error={errors.street} className="col-span-6 sm:col-span-4">
                    <input
                      id="f-street"
                      value={fields.street}
                      onChange={set('street')}
                      autoComplete="address-line1"
                      maxLength={200}
                      className={`input ${errors.street ? 'input-error' : ''}`}
                    />
                  </Field>
                  <Field id="number" label="Número" error={errors.number} className="col-span-3 sm:col-span-2">
                    <input
                      id="f-number"
                      ref={numberRef}
                      value={fields.number}
                      onChange={set('number')}
                      autoComplete="address-line2"
                      maxLength={20}
                      placeholder="1000"
                      className={`input ${errors.number ? 'input-error' : ''}`}
                    />
                  </Field>
                  <Field id="complement" label="Complemento" error={errors.complement} className="col-span-3 sm:col-span-6">
                    <input id="f-complement" value={fields.complement} onChange={set('complement')} maxLength={100} placeholder="Apto / Bloco" className="input" />
                  </Field>
                  <Field id="district" label="Bairro" error={errors.district} className="col-span-6 sm:col-span-2">
                    <input id="f-district" value={fields.district} onChange={set('district')} maxLength={100} className={`input ${errors.district ? 'input-error' : ''}`} />
                  </Field>
                  <Field id="city" label="Cidade" error={errors.city} className="col-span-4 sm:col-span-3">
                    <input
                      id="f-city"
                      value={fields.city}
                      onChange={set('city')}
                      autoComplete="address-level2"
                      maxLength={100}
                      className={`input ${errors.city ? 'input-error' : ''}`}
                    />
                  </Field>
                  <Field id="state" label="UF" error={errors.state} className="col-span-2 sm:col-span-1">
                    <select
                      id="f-state"
                      value={fields.state}
                      onChange={set('state')}
                      autoComplete="address-level1"
                      className={`input px-gutter-sm ${errors.state ? 'input-error' : ''}`}
                    >
                      <option value="">--</option>
                      {UFS.map((uf) => (
                        <option key={uf} value={uf}>
                          {uf}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <fieldset className="grid grid-cols-1 gap-gutter-sm pt-gutter-sm sm:grid-cols-2">
                  <legend className="label sm:col-span-2">Escolha o frete</legend>
                  <ShipOption checked={shipping === 'sedex'} onChange={() => chooseDelivery('sedex')} title="SEDEX Express" desc="2 a 3 dias úteis" price={sedexCents} />
                  <ShipOption checked={shipping === 'pac'} onChange={() => chooseDelivery('pac')} title="PAC Econômico" desc="5 a 7 dias úteis" price={pacFree ? 0 : pacCents} />
                </fieldset>
              </>
            )}
          </Section>

          <Section title="3. Pagamento" tag="Pix">
            <div className="grid grid-cols-3 gap-gutter-sm">
              <div
                className="flex min-h-14 flex-col items-center justify-center gap-gutter-xs border border-matte-black bg-matte-black px-gutter-sm text-cream"
                aria-current="true"
              >
                <span className="font-label text-label-lg uppercase">Pix</span>
                <span className="font-body text-body-sm text-cream/80">aprovação na hora</span>
              </div>
              <div
                className="flex min-h-14 flex-col items-center justify-center border border-outline-variant bg-surface px-gutter-sm text-on-surface-variant opacity-60"
                aria-disabled="true"
              >
                <span className="font-label text-label-lg uppercase">Cartão</span>
                <span className="font-body text-body-sm">em breve</span>
              </div>
              <div
                className="flex min-h-14 flex-col items-center justify-center border border-outline-variant bg-surface px-gutter-sm text-on-surface-variant opacity-60"
                aria-disabled="true"
              >
                <span className="font-label text-label-lg uppercase">Boleto</span>
                <span className="font-body text-body-sm">em breve</span>
              </div>
            </div>
            <div className="space-y-gutter-sm border border-outline-variant bg-surface-low p-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <QrCode className="h-6 w-6" />
                <p className="font-headline text-headline-sm uppercase">Pagamento instantâneo via Pix</p>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                Ao clicar em <strong className="text-on-surface">Pagar agora</strong>, geramos seu <strong className="text-on-surface">QR Code e código Pix Copia e Cola</strong>. A
                confirmação é automática em segundos e o pedido entra em separação na hora.
              </p>
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              Ao finalizar você concorda com nossa{' '}
              <Link href="/privacidade" className="underline" target="_blank">
                política de privacidade
              </Link>{' '}
              e de{' '}
              <Link href="/trocas" className="underline" target="_blank">
                trocas
              </Link>
              .
            </p>
          </Section>

          {errors.form && (
            <p role="alert" className="border border-error bg-error/5 p-gutter-md font-body text-body-md text-error">
              {errors.form}
            </p>
          )}

          <div className="sticky bottom-0 z-20 -mx-gutter-md border-t border-outline-variant bg-surface p-gutter-md lg:hidden">
            <button type="submit" disabled={submitting || !quote || quoting} className="btn-primary w-full font-headline text-headline-sm">
              {submitting ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Lock className="h-5 w-5" />}
              <span>{submitting ? 'Gerando Pix...' : `Pagar agora${total ? ` — ${formatBRL(total)}` : ''}`}</span>
            </button>
          </div>
        </form>

        <aside aria-label="Resumo do pedido" className="hidden lg:sticky lg:top-24 lg:col-span-5 lg:block">
          {summary}
        </aside>
      </div>
    </>
  )
}

function Section({ title, tag, gold, goldTag, children }: { title: string; tag: string; gold?: boolean; goldTag?: boolean; children: React.ReactNode }) {
  return (
    <section className="card space-y-gutter-md p-gutter-md sm:p-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-sm">
        <h2 className="font-headline text-headline-md uppercase">{title}</h2>
        <span
          className={`shrink-0 font-label text-label-sm uppercase ${goldTag ? 'bg-gold px-gutter-sm py-gutter-xs text-matte-black' : gold ? 'text-gold-dark' : 'text-on-surface-variant'}`}
        >
          {tag}
        </span>
      </div>
      {children}
    </section>
  )
}

function Field({ id, label, error, className = '', children }: { id: string; label: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={`f-${id}`} className="label">
        {label}
      </label>
      {children}
      {error && <p className="mt-gutter-xs font-body text-body-sm text-error">{error}</p>}
    </div>
  )
}

function ModeOption({ checked, onChange, icon, title, desc }: { checked: boolean; onChange: () => void; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <label
      className={`flex min-h-16 cursor-pointer items-center gap-gutter-sm border p-gutter-sm transition-colors ${checked ? 'border-matte-black bg-matte-black text-cream' : 'border-outline-variant bg-surface hover:border-matte-black'}`}
    >
      <input type="radio" name="delivery_mode" checked={checked} onChange={onChange} className="sr-only" />
      {icon}
      <span>
        <strong className="block font-label text-label-lg uppercase">{title}</strong>
        <span className={`block font-body text-body-sm ${checked ? 'text-cream/80' : 'text-on-surface-variant'}`}>{desc}</span>
      </span>
    </label>
  )
}

function ShipOption({ checked, onChange, title, desc, price }: { checked: boolean; onChange: () => void; title: string; desc: string; price: number | null }) {
  return (
    <label
      className={`flex min-h-[52px] cursor-pointer items-center justify-between gap-gutter-sm border p-gutter-sm ${checked ? 'border-matte-black bg-surface-low' : 'border-outline-variant bg-surface'}`}
    >
      <span className="flex items-center gap-gutter-sm">
        <input type="radio" name="shipping" checked={checked} onChange={onChange} className="h-4 w-4 accent-matte-black" />
        <span>
          <strong className="block font-label text-label-md uppercase">{title}</strong>
          <span className="block font-body text-body-sm text-on-surface-variant">{desc}</span>
        </span>
      </span>
      {price != null && <span className="font-headline text-headline-sm tabular-nums">{price === 0 ? 'Grátis' : formatBRL(price)}</span>}
    </label>
  )
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`flex justify-between ${accent ? 'font-semibold text-gold-dark' : 'text-on-surface-variant'}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
}
