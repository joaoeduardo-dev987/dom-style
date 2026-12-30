import { BannerForm, type LinkOption } from '@/components/admin/BannerForm'
import { PageTitle, Panel } from '@/components/admin/ui'
import { requireAdmin } from '@/lib/auth'
import { createServiceClient } from '@/lib/supabase/server'
import type { Banner, BannerSlot } from '@/lib/types'

export const metadata = { title: 'Banners' }

const SLOTS: { slot: BannerSlot; title: string; where: string }[] = [
  { slot: 'hero', title: 'Banner principal', where: 'O primeiro que o cliente vê, no topo da página inicial.' },
  { slot: 'meio-1', title: 'Banner do meio', where: 'Entre as roupas e os tênis.' },
  { slot: 'meio-2', title: 'Banner de baixo', where: 'Depois dos tênis, antes do cadastro de e-mail.' },
]

export default async function BannersPage() {
  await requireAdmin()
  const db = createServiceClient()
  const [{ data, error }, { data: cats }] = await Promise.all([
    db.from('banners').select('slot, image_desktop, image_mobile, title, subtitle, button_label, link, active'),
    db.from('categories').select('slug, name').order('sort'),
  ])
  const banners = new Map(((data ?? []) as Banner[]).map((b) => [b.slot, b]))
  const links: LinkOption[] = [
    { value: '/loja', label: 'Todos os produtos' },
    { value: '/loja?grupo=roupas', label: 'Todas as roupas' },
    { value: '/loja?grupo=calcados', label: 'Tênis & chinelos' },
    ...((cats ?? []) as { slug: string; name: string }[]).map((c) => ({ value: `/loja?categoria=${c.slug}`, label: `Categoria: ${c.name}` })),
  ]

  return (
    <>
      <PageTitle title="Banners" description="As imagens grandes da página inicial. Troque a foto, o texto e para onde o banner leva." />
      {error && (
        <p className="mb-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          A tabela de banners ainda não existe. Rode o arquivo <strong>supabase/migrations/0003_vitrine.sql</strong> no SQL Editor do Supabase.
        </p>
      )}
      <div className="space-y-6">
        {SLOTS.map((s, i) => (
          <Panel key={s.slot} title={`${i + 1}. ${s.title}`} description={s.where}>
            <BannerForm slot={s.slot} banner={banners.get(s.slot) ?? null} links={links} />
          </Panel>
        ))}
      </div>
    </>
  )
}
