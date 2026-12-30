import type { MetadataRoute } from 'next'
import { getAllProducts } from '@/lib/catalog'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '')
  const products = await getAllProducts().catch(() => [])
  return [
    { url: `${site}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${site}/loja`, changeFrequency: 'daily', priority: 0.9 },
    ...products.map((p) => ({ url: `${site}/produto/${p.slug}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
  ]
}
