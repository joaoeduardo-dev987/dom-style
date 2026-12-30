import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import { Barlow_Condensed, Commissioner, Pinyon_Script } from 'next/font/google'
import './globals.css'

const barlow = Barlow_Condensed({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-barlow', display: 'swap' })
const pinyon = Pinyon_Script({ subsets: ['latin'], weight: '400', variable: '--font-pinyon', display: 'swap' })
const commissioner = Commissioner({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-commissioner', display: 'swap' })

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Dom Style — Streetwear Masculino Premium', template: '%s | Dom Style' },
  description:
    'Moda masculina: camisetas, polos, conjuntos, bermudas, tênis e looks completos. Pagamento por Pix e envio para todo o Brasil.',
  openGraph: { type: 'website', locale: 'pt_BR', siteName: 'Dom Style' },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: '#0B0B0B',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Ler os headers torna todas as páginas dinâmicas, o que é necessário para
  // o nonce da Content-Security-Policy ser aplicado em cada resposta.
  await headers()
  return (
    <html lang="pt-BR" className={`${barlow.variable} ${pinyon.variable} ${commissioner.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  )
}
