import Link from 'next/link'
import { Logo } from '@/components/store/Logo'

export function Footer() {
  const instagram = process.env.NEXT_PUBLIC_INSTAGRAM_URL
  const tiktok = process.env.NEXT_PUBLIC_TIKTOK_URL
  return (
    <footer className="border-t border-dark-outline-variant bg-matte-black px-gutter-md py-section text-cream md:px-gutter-lg">
      <div className="mx-auto grid max-w-[1360px] grid-cols-2 gap-gutter-xl border-b border-dark-outline-variant pb-gutter-xl md:grid-cols-4">
        <div className="col-span-2 flex flex-col gap-gutter-sm md:col-span-1">
          <Logo dark />
          <p className="font-body text-body-sm text-dark-on-surface-variant">
            Moda masculina streetwear premium. Modelagem própria e envio rápido para todo o Brasil.
          </p>
        </div>
        <div className="flex flex-col gap-gutter-sm">
          <h3 className="font-headline text-headline-sm text-gold uppercase">Institucional</h3>
          <Link href="/sobre" className="font-body text-body-md text-dark-on-surface-variant hover:text-cream">Sobre a Dom</Link>
          <Link href="/trocas" className="font-body text-body-md text-dark-on-surface-variant hover:text-cream">Trocas e devoluções</Link>
          <Link href="/guia-de-medidas" className="font-body text-body-md text-dark-on-surface-variant hover:text-cream">Guia de Medidas</Link>
          <Link href="/privacidade" className="font-body text-body-md text-dark-on-surface-variant hover:text-cream">Privacidade</Link>
        </div>
        <div className="flex flex-col gap-gutter-sm">
          <h3 className="font-headline text-headline-sm text-gold uppercase">Redes Sociais</h3>
          {instagram && (
            <a href={instagram} target="_blank" rel="noopener noreferrer" className="font-body text-body-md text-dark-on-surface-variant hover:text-cream">@domstyle.oficial</a>
          )}
          {tiktok && (
            <a href={tiktok} target="_blank" rel="noopener noreferrer" className="font-body text-body-md text-dark-on-surface-variant hover:text-cream">TikTok Dom</a>
          )}
        </div>
        <div className="col-span-2 flex flex-col gap-gutter-sm md:col-span-1">
          <h3 className="font-headline text-headline-sm text-gold uppercase">Pagamento</h3>
          <div className="flex flex-wrap gap-gutter-xs">
            <span className="border border-dark-outline-variant px-gutter-sm py-gutter-xs font-label text-label-sm">PIX</span>
          </div>
          <p className="font-body text-body-sm text-dark-on-surface-variant">Pagamento instantâneo e 100% seguro via Pix.</p>
        </div>
      </div>
      <div className="mx-auto flex max-w-[1360px] flex-col gap-gutter-xs pt-gutter-lg md:flex-row md:items-center md:justify-between">
        <p className="font-body text-body-sm text-dark-on-surface-variant">© {new Date().getFullYear()} Dom Style. Todos os direitos reservados.</p>
        <p className="font-body text-body-sm text-dark-on-surface-variant">São Paulo · Brasil</p>
      </div>
    </footer>
  )
}
