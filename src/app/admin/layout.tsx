import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { default: 'Painel', template: '%s | Painel Dom Style' },
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer',
}

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#F6F6F4]">{children}</div>
}
