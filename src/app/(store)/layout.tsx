import { CartProvider } from '@/components/cart/CartProvider'
import { CartDrawer, type Suggestion } from '@/components/cart/CartDrawer'
import { Footer } from '@/components/store/Footer'
import { Header } from '@/components/store/Header'
import { WhatsAppButton } from '@/components/store/WhatsAppButton'
import { getAllProducts, getCategories } from '@/lib/catalog'

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [categories, products] = await Promise.all([getCategories(), getAllProducts()])

  // "Complete seu look": acessórios em estoque, de preferência tamanho único.
  const suggestions: Suggestion[] = products
    .filter((p) => !p.is_combo && p.variants.some((v) => v.stock > 0))
    .sort((a, b) => Number(b.variants.length === 1) - Number(a.variants.length === 1) || a.price_cents - b.price_cents)
    .slice(0, 4)
    .map((p) => {
      const inStock = p.variants.filter((v) => v.stock > 0)
      const only = inStock.length === 1 && p.variants.length === 1 ? inStock[0]! : null
      return {
        productId: p.id,
        slug: p.slug,
        name: p.name,
        image: p.images[0] ?? null,
        priceCents: p.price_cents,
        variant: only ? { id: only.id, color: only.color, size: only.size, stock: only.stock } : null,
      }
    })

  return (
    <CartProvider>
      <div className="flex min-h-screen flex-col">
        <Header categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
      <CartDrawer suggestions={suggestions} />
      <WhatsAppButton text="Olá! Vim pelo site da Dom Style." />
    </CartProvider>
  )
}
