'use client'

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Nunca exibe detalhes técnicos do erro para o visitante.
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-gutter-md px-gutter-md text-center">
      <h1 className="font-headline text-headline-lg uppercase">Algo deu errado</h1>
      <p className="font-body text-body-lg text-on-surface-variant">Tente novamente em instantes.</p>
      <button type="button" onClick={reset} className="btn-primary">
        Tentar de novo
      </button>
    </div>
  )
}
