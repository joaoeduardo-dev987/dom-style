import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-gutter-md px-gutter-md text-center">
      <span className="font-script text-script text-gold-dark">Ops</span>
      <h1 className="font-headline text-headline-lg uppercase">Página não encontrada</h1>
      <p className="font-body text-body-lg text-on-surface-variant">O link pode ter expirado ou a peça saiu do catálogo.</p>
      <Link href="/" className="btn-primary">
        Voltar para a loja
      </Link>
    </div>
  )
}
