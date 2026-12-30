import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { PageTitle } from '@/components/admin/ui'
import { ProductForm, type CategoryOption } from '@/components/admin/ProductForm'
import { requireAdmin } from '@/lib/auth'
import { createServiceClient } from '@/lib/supabase/server'

export const metadata = { title: 'Cadastrar produto' }

export default async function NewProductPage() {
  await requireAdmin()
  const { data } = await createServiceClient().from('categories').select('id, name, slug').order('sort')
  return (
    <>
      <Link href="/admin/produtos" className="mb-4 inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft className="h-4 w-4" /> Voltar para produtos
      </Link>
      <PageTitle title="Cadastrar produto" description="Siga as 4 etapas abaixo. No fim, clique em “Cadastrar produto”." />
      <ProductForm categories={(data ?? []) as CategoryOption[]} product={null} />
    </>
  )
}
