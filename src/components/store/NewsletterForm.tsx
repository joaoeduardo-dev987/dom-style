'use client'

import { useActionState } from 'react'
import { subscribeNewsletterAction } from '@/app/actions/store'

export function NewsletterForm() {
  const [state, action, pending] = useActionState(subscribeNewsletterAction, null)
  return (
    <form action={action} className="flex w-full flex-col gap-gutter-sm sm:flex-row sm:flex-wrap">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <input
        type="email"
        name="email"
        required
        maxLength={254}
        inputMode="email"
        autoComplete="email"
        placeholder="Digite seu melhor e-mail"
        aria-label="Seu e-mail"
        className="min-h-12 flex-1 border border-dark-outline-variant bg-dark-container px-gutter-md text-body-lg text-cream outline-none placeholder:text-dark-on-surface-variant focus:border-gold"
      />
      <button type="submit" disabled={pending} className="min-h-12 shrink-0 bg-gold px-gutter-xl font-label text-label-lg tracking-widest text-matte-black uppercase disabled:opacity-60">
        {pending ? 'Enviando...' : 'Quero receber'}
      </button>
      {state && (
        <p role="status" className={`w-full font-body text-body-md sm:basis-full ${state.ok ? 'text-gold' : 'text-error-light'}`}>
          {state.message}
        </p>
      )}
    </form>
  )
}
