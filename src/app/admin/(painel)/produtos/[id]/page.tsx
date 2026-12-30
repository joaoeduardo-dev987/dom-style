import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CheckCircle2, ExternalLink } from 'lucide-react'
import { deleteProductAction } from '@/app/admin/actions'
import { PageTitle } from '@/components/admin/ui'
import { ProductForm, type CategoryOption, type EditableProduct } from '@/components/admin/ProductForm'
import { requireAdmin } from '@/lib/auth'
import { createServiceClient } from '@/lib/supabase/server'

export const metadata = { title: 'Editar produto' }

export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ criado?: string; salvo?: string }> }) {
  await requireAdmin()
  const { id } = await params
  const { criado, salvo } = await searchParams
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const db = createServiceClient()
  const [{ data: product }, { data: categories }] = await Promise.all([
    db
      .from('products')
      .select(
        'id, updated_at, slug, name, category_id, description, composition, combo_items, price_cents, compare_at_cents, badge, images, hover_image, is_combo, active, featured, sort, variants:product_variants(id, color, color_hex, size, stock, sort)',
      )
      .eq('id', id)
      .maybeSingle(),
    db.from('categories').select('id, name, slug').order('sort'),
  ])
  if (!product) notFound()
  const p = product as unknown as EditableProduct
  p.variants.sort((a, b) => a.sort - b.sort)

  return (
    <>
      <Link href="/admin/produtos" className="mb-4 inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft className="h-4 w-4" /> Voltar para produtos
      </Link>
      <PageTitle title={p.name}>
        <Link href={`/produto/${p.slug}`} target="_blank" className="adm-btn-light">
          <ExternalLink className="h-4 w-4" /> Ver na loja
        </Link>
      </PageTitle>
      {(criado || salvo) && (
        <p className="mb-6 flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-[15px] font-medium text-emerald-800">
          <CheckCircle2 className="h-5 w-5" /> {criado ? 'Produto cadastrado! Ele já aparece na loja.' : 'Alterações salvas.'}
        </p>
      )}
      <ProductForm
        key={`${p.updated_at}|${p.images.join(',')}|${p.hover_image ?? ''}|${p.variants.map((v) => `${v.id}:${v.stock}`).join(',')}`}
        categories={(categories ?? []) as CategoryOption[]}
        product={p}
      />

      <details className="adm-card mt-6 p-5">
        <summary className="cursor-pointer text-sm font-medium text-red-700">Excluir este produto</summary>
        <form action={deleteProductAction} className="mt-4 space-y-3">
          <input type="hidden" name="id" value={p.id} />
          <p className="text-sm text-neutral-600">
            Se a ideia é só tirar da loja por um tempo, use “Produto visível na loja” na etapa 4. Excluir apaga o produto e as fotos (pedidos antigos continuam com o histórico).
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="confirm" value="sim" required className="h-4 w-4 accent-red-600" />
            Sim, quero excluir de vez
          </label>
          <button type="submit" className="adm-btn-danger">Excluir produto</button>
        </form>
      </details>
    </>
  )
}
