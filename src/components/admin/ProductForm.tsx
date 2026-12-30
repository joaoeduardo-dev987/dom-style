'use client'

import Image from 'next/image'
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Plus, Trash2, X } from 'lucide-react'
import { startTransition, useActionState, useRef, useState } from 'react'
import { saveProductAction } from '@/app/admin/actions'
import { centsToInput, parseBRLToCents, slugify } from '@/lib/format'

export type EditableProduct = {
  id: string
  updated_at: string
  slug: string
  name: string
  category_id: string | null
  description: string
  composition: string
  combo_items: string[]
  price_cents: number
  compare_at_cents: number | null
  badge: string | null
  images: string[]
  hover_image: string | null
  is_combo: boolean
  active: boolean
  featured: boolean
  sort: number
  variants: { id: string; color: string; color_hex: string | null; size: string; stock: number; sort: number }[]
}

export type CategoryOption = { id: string; name: string; slug: string }

type Photo = { kind: 'url'; url: string } | { kind: 'file'; file: File; preview: string }
type SizeRow = { key: string; size: string; stock: string }
type ColorGroup = { key: string; color: string; hex: string; sizes: SizeRow[] }

const PRESETS: { label: string; sizes: string[]; cats: string[] }[] = [
  { label: 'P, M, G, GG', sizes: ['P', 'M', 'G', 'GG'], cats: ['camisetas', 'polos', 'conjuntos', 'bermudas', 'combos'] },
  { label: '36 ao 46', sizes: ['36', '38', '40', '42', '44', '46'], cats: [] },
  { label: 'Tênis 37 ao 44', sizes: ['37', '38', '39', '40', '41', '42', '43', '44'], cats: ['tenis'] },
  { label: 'Chinelo', sizes: ['35/36', '37/38', '39/40', '41/42', '43/44'], cats: ['chinelos'] },
  { label: 'Tamanho único', sizes: ['Único'], cats: [] },
]

const MAX_SIDE = 2400
const MAX_BYTES = 4.5 * 1024 * 1024

let seq = 0
const newKey = () => `k${++seq}`

/** Fotos de celular costumam ser enormes: reduz para 2400 px (qualidade alta) antes de enviar. */
async function preparePhoto(file: File): Promise<File | string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return `“${file.name}” não é JPG, PNG ou WEBP. No iPhone, envie a foto como JPG.`
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
    if (scale === 1 && file.size <= MAX_BYTES) {
      bmp.close()
      return file
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * scale)
    canvas.height = Math.round(bmp.height * scale)
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    bmp.close()
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.92))
    if (!blob) return `Não foi possível ler “${file.name}”.`
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
  } catch {
    return `Não foi possível ler “${file.name}”.`
  }
}

function badgeKind(badge: string | null): string {
  if (!badge) return ''
  if (badge === 'NOVO' || badge === 'COMBO') return badge
  if (/%\s*OFF$/i.test(badge)) return 'PROMO'
  return 'custom'
}

function groupsFrom(product: EditableProduct | null): ColorGroup[] {
  if (!product?.variants.length) return [{ key: newKey(), color: '', hex: '#111111', sizes: [] }]
  const out: ColorGroup[] = []
  for (const v of product.variants) {
    let g = out.find((x) => x.color === v.color)
    if (!g) {
      g = { key: newKey(), color: v.color, hex: v.color_hex ?? '#111111', sizes: [] }
      out.push(g)
    }
    g.sizes.push({ key: newKey(), size: v.size, stock: String(v.stock) })
  }
  return out
}

export function ProductForm({ categories, product }: { categories: CategoryOption[]; product: EditableProduct | null }) {
  const [state, dispatch, pending] = useActionState(saveProductAction, null)
  const [localError, setLocalError] = useState<string | null>(null)

  const [main, setMain] = useState<Photo | null>(product?.images[0] ? { kind: 'url', url: product.images[0] } : null)
  const [hover, setHover] = useState<Photo | null>(product?.hover_image ? { kind: 'url', url: product.hover_image } : null)
  const [extras, setExtras] = useState<Photo[]>((product?.images.slice(1) ?? []).map((url) => ({ kind: 'url', url })))

  const [name, setName] = useState(product?.name ?? '')
  const [slug, setSlug] = useState(product?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(!!product)
  const [categoryId, setCategoryId] = useState(product?.category_id ?? '')
  const [price, setPrice] = useState(product ? centsToInput(product.price_cents) : '')
  const [compare, setCompare] = useState(product?.compare_at_cents ? centsToInput(product.compare_at_cents) : '')
  const [badge, setBadge] = useState(badgeKind(product?.badge ?? null))
  const [groups, setGroups] = useState<ColorGroup[]>(() => groupsFrom(product))

  const category = categories.find((c) => c.id === categoryId)
  const priceCents = parseBRLToCents(price)
  const compareCents = compare.trim() ? parseBRLToCents(compare) : null
  const discount = priceCents && compareCents && compareCents > priceCents ? Math.round((1 - priceCents / compareCents) * 100) : null

  // ------------------------------------------------------------- fotos
  const pick = async (files: FileList | null, apply: (photos: Photo[]) => void) => {
    if (!files?.length) return
    setLocalError(null)
    const out: Photo[] = []
    for (const f of Array.from(files)) {
      const r = await preparePhoto(f)
      if (typeof r === 'string') {
        setLocalError(r)
        continue
      }
      out.push({ kind: 'file', file: r, preview: URL.createObjectURL(r) })
    }
    if (out.length) apply(out)
  }
  const moveExtra = (i: number, dir: -1 | 1) =>
    setExtras((xs) => {
      const j = i + dir
      if (j < 0 || j >= xs.length) return xs
      const next = [...xs]
      ;[next[i], next[j]] = [next[j]!, next[i]!]
      return next
    })

  // ------------------------------------------------------------- tamanhos
  const updateGroup = (key: string, patch: Partial<ColorGroup>) => setGroups((gs) => gs.map((g) => (g.key === key ? { ...g, ...patch } : g)))
  const addSizes = (key: string, sizes: string[]) =>
    setGroups((gs) =>
      gs.map((g) =>
        g.key === key
          ? { ...g, sizes: [...g.sizes, ...sizes.filter((s) => !g.sizes.some((x) => x.size.toLowerCase() === s.toLowerCase())).map((s) => ({ key: newKey(), size: s, stock: '' }))] }
          : g,
      ),
    )
  const updateSize = (gk: string, sk: string, patch: Partial<SizeRow>) =>
    setGroups((gs) => gs.map((g) => (g.key === gk ? { ...g, sizes: g.sizes.map((s) => (s.key === sk ? { ...s, ...patch } : s)) } : g)))
  const removeSize = (gk: string, sk: string) => setGroups((gs) => gs.map((g) => (g.key === gk ? { ...g, sizes: g.sizes.filter((s) => s.key !== sk) } : g)))
  const suggested = PRESETS.find((p) => category && p.cats.includes(category.slug))
  const totalStock = groups.reduce((t, g) => t + g.sizes.reduce((s, x) => s + (Number.parseInt(x.stock, 10) || 0), 0), 0)

  // ------------------------------------------------------------- envio
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLocalError(null)
    const fail = (msg: string, anchor: string) => {
      setLocalError(msg)
      document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    if (!main) return fail('Coloque a foto da peça.', 'etapa-fotos')
    if (!name.trim()) return fail('Escreva o nome do produto.', 'etapa-info')
    if (!categoryId) return fail('Escolha a categoria.', 'etapa-info')
    if (priceCents == null) return fail('Preço inválido. Escreva assim: 179,90', 'etapa-info')
    const filled = groups.filter((g) => g.sizes.length)
    if (!filled.length) return fail('Adicione pelo menos um tamanho.', 'etapa-tamanhos')
    if (filled.length > 1 && filled.some((g) => !g.color.trim())) return fail('Escreva o nome de cada cor.', 'etapa-tamanhos')
    if (filled.some((g) => g.sizes.some((s) => !/^\d{1,5}$/.test(s.stock.trim()))))
      return fail('Coloque a quantidade em estoque de cada tamanho (0 se não tiver).', 'etapa-tamanhos')

    const fd = new FormData(e.currentTarget)
    if (main.kind === 'url') fd.set('main_keep', main.url)
    else fd.set('main_file', main.file)
    if (hover?.kind === 'url') fd.set('hover_keep', hover.url)
    else if (hover?.kind === 'file') fd.set('hover_file', hover.file)
    fd.set('extra_keep', JSON.stringify(extras.flatMap((x) => (x.kind === 'url' ? [x.url] : []))))
    for (const x of extras) if (x.kind === 'file') fd.append('extra_files', x.file)
    fd.set(
      'variants',
      JSON.stringify(
        filled.flatMap((g) =>
          g.sizes.map((s) => ({ color: g.color.trim() || 'Única', color_hex: g.hex || null, size: s.size.trim(), stock: Number.parseInt(s.stock, 10) })),
        ),
      ),
    )
    startTransition(() => dispatch(fd))
  }

  const error = localError ?? state?.error

  return (
    <form onSubmit={onSubmit} className="space-y-6 pb-28">
      {product && <input type="hidden" name="id" value={product.id} />}

      {/* 1. FOTOS ------------------------------------------------------- */}
      <Step id="etapa-fotos" n={1} title="Fotos" text="A foto da peça aparece na loja. A foto vestindo aparece quando o cliente passa o mouse em cima.">
        <div className="grid grid-cols-2 gap-4 md:max-w-xl">
          <PhotoSlot label="Foto da peça" hint="Só a roupa, fundo limpo" photo={main} required onPick={(f) => pick(f, ([p]) => setMain(p!))} onRemove={() => setMain(null)} />
          <PhotoSlot label="Foto vestindo" hint="Alguém usando a peça" photo={hover} onPick={(f) => pick(f, ([p]) => setHover(p!))} onRemove={() => setHover(null)} />
        </div>
        <div className="mt-6">
          <p className="adm-label">Mais fotos (opcional)</p>
          <p className="adm-hint mt-0 mb-3">Detalhes, costas, etiqueta… Aparecem na página do produto.</p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">
            {extras.map((x, i) => (
              <div key={x.kind === 'url' ? x.url : x.preview} className="group relative aspect-[3/4] overflow-hidden rounded-xl bg-neutral-100 ring-1 ring-neutral-200">
                <PhotoImg photo={x} sizes="140px" />
                <div className="absolute inset-x-1 bottom-1 flex justify-between gap-1">
                  <IconBtn label="Mover para a esquerda" onClick={() => moveExtra(i, -1)} disabled={i === 0}><ArrowLeft className="h-3.5 w-3.5" /></IconBtn>
                  <IconBtn label="Remover foto" onClick={() => setExtras((xs) => xs.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
                  <IconBtn label="Mover para a direita" onClick={() => moveExtra(i, 1)} disabled={i === extras.length - 1}><ArrowRight className="h-3.5 w-3.5" /></IconBtn>
                </div>
              </div>
            ))}
            {extras.length < 8 && (
              <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-neutral-300 text-neutral-500 transition hover:border-neutral-500 hover:text-neutral-800">
                <Plus className="h-5 w-5" />
                <span className="text-xs">Adicionar</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { void pick(e.target.files, (ps) => setExtras((xs) => [...xs, ...ps].slice(0, 8))); e.target.value = '' }} />
              </label>
            )}
          </div>
        </div>
      </Step>

      {/* 2. INFORMAÇÕES ------------------------------------------------- */}
      <Step id="etapa-info" n={2} title="Informações" text="Nome, categoria e preço.">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <label htmlFor="name" className="adm-label">Nome do produto</label>
            <input
              id="name"
              name="name"
              value={name}
              maxLength={120}
              placeholder="Ex.: Camiseta Oversized Preta"
              onChange={(e) => {
                setName(e.target.value)
                if (!slugTouched) setSlug(slugify(e.target.value))
              }}
              className="adm-input"
            />
          </div>
          <div>
            <label htmlFor="category_id" className="adm-label">Categoria</label>
            <select id="category_id" name="category_id" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="adm-input">
              <option value="">Escolha…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="price" className="adm-label">Preço</label>
              <Money id="price" name="price" value={price} onChange={setPrice} placeholder="179,90" />
            </div>
            <div>
              <label htmlFor="compare_at" className="adm-label">Preço antigo <span className="font-normal text-neutral-400">(opcional)</span></label>
              <Money id="compare_at" name="compare_at" value={compare} onChange={setCompare} placeholder="219,90" />
            </div>
            <p className="adm-hint col-span-2 mt-0">
              {discount ? `O cliente vê o preço antigo riscado: ${discount}% de desconto.` : 'O preço antigo aparece riscado, para mostrar desconto.'}
            </p>
          </div>

          <fieldset className="md:col-span-2">
            <legend className="adm-label">Etiqueta na foto</legend>
            <div className="flex flex-wrap gap-2">
              {[
                ['', 'Nenhuma'],
                ['NOVO', 'Novo'],
                ['PROMO', discount ? `Promoção (${discount}% OFF)` : 'Promoção'],
                ['COMBO', 'Combo'],
                ['custom', 'Outro texto'],
              ].map(([v, l]) => (
                <label key={v} className={`cursor-pointer rounded-full px-4 py-2 text-sm ring-1 transition ${badge === v ? 'bg-neutral-900 text-white ring-neutral-900' : 'bg-white text-neutral-700 ring-neutral-300 hover:ring-neutral-500'}`}>
                  <input type="radio" name="badge_kind" value={v} checked={badge === v} onChange={() => setBadge(v!)} className="sr-only" />
                  {l}
                </label>
              ))}
            </div>
            {badge === 'custom' && (
              <input name="badge_custom" defaultValue={badgeKind(product?.badge ?? null) === 'custom' ? product!.badge! : ''} maxLength={30} placeholder="Ex.: ÚLTIMAS PEÇAS" className="adm-input mt-3 max-w-xs uppercase" />
            )}
            {badge === 'PROMO' && !discount && <p className="adm-hint text-amber-700">Preencha o preço antigo para calcular a promoção.</p>}
          </fieldset>

          <div className="md:col-span-2">
            <label htmlFor="description" className="adm-label">Descrição</label>
            <textarea id="description" name="description" rows={4} maxLength={4000} defaultValue={product?.description ?? ''} placeholder="Conte como é a peça: caimento, estilo, para que ocasião…" className="adm-input" />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="composition" className="adm-label">Tecido e cuidados <span className="font-normal text-neutral-400">(opcional)</span></label>
            <textarea id="composition" name="composition" rows={2} maxLength={2000} defaultValue={product?.composition ?? ''} placeholder="Ex.: 100% algodão. Lavar do avesso." className="adm-input" />
          </div>
        </div>
      </Step>

      {/* 3. TAMANHOS ---------------------------------------------------- */}
      <Step id="etapa-tamanhos" n={3} title="Tamanhos e estoque" text="Escolha os tamanhos e diga quantas peças você tem de cada um. Com 0 o tamanho aparece como esgotado.">
        <div className="space-y-4">
          {groups.map((g, gi) => (
            <div key={g.key} className="rounded-xl border border-neutral-200 p-4">
              <div className="mb-4 flex flex-wrap items-end gap-3">
                <div className="min-w-0 flex-1">
                  <label htmlFor={`color-${g.key}`} className="adm-label">
                    {groups.length > 1 ? `Cor ${gi + 1}` : 'Cor'} <span className="font-normal text-neutral-400">{groups.length > 1 ? '' : '(opcional)'}</span>
                  </label>
                  <div className="flex gap-2">
                    <input type="color" aria-label="Escolher a cor" value={g.hex} onChange={(e) => updateGroup(g.key, { hex: e.target.value })} className="h-11 w-12 shrink-0 cursor-pointer rounded-xl border border-neutral-300 bg-white p-1" />
                    <input id={`color-${g.key}`} value={g.color} maxLength={40} placeholder="Ex.: Preto" onChange={(e) => updateGroup(g.key, { color: e.target.value })} className="adm-input max-w-xs" />
                  </div>
                </div>
                {groups.length > 1 && (
                  <button type="button" onClick={() => setGroups((gs) => gs.filter((x) => x.key !== g.key))} className="adm-btn-light text-red-700">
                    <Trash2 className="h-4 w-4" /> Remover cor
                  </button>
                )}
              </div>

              {g.sizes.length > 0 && (
                <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {g.sizes.map((s) => (
                    <div key={s.key} className="flex items-center gap-2 rounded-xl bg-neutral-50 p-2 ring-1 ring-neutral-200">
                      <span className="w-14 shrink-0 text-center text-[15px] font-semibold">{s.size}</span>
                      <input
                        inputMode="numeric"
                        aria-label={`Quantidade do tamanho ${s.size}`}
                        value={s.stock}
                        placeholder="qtd."
                        onChange={(e) => updateSize(g.key, s.key, { stock: e.target.value.replace(/\D/g, '').slice(0, 5) })}
                        className={`adm-input min-h-10 w-full px-2 text-center ${s.stock === '' ? 'border-amber-400' : ''}`}
                      />
                      <button type="button" aria-label={`Remover tamanho ${s.size}`} onClick={() => removeSize(g.key, s.key)} className="shrink-0 rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-800">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-neutral-500">{g.sizes.length ? 'Adicionar:' : 'Escolha a grade:'}</span>
                {[...PRESETS].sort((a, b) => Number(b === suggested) - Number(a === suggested)).map((p) => (
                  <button key={p.label} type="button" onClick={() => addSizes(g.key, p.sizes)} className={`rounded-full px-3 py-1.5 text-sm ring-1 transition ${p === suggested ? 'bg-neutral-900 text-white ring-neutral-900' : 'bg-white ring-neutral-300 hover:ring-neutral-500'}`}>
                    {p.label}
                  </button>
                ))}
                <OtherSize onAdd={(s) => addSizes(g.key, [s])} />
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => setGroups((gs) => [...gs, { key: newKey(), color: '', hex: '#111111', sizes: [] }])} className="adm-btn-light">
              <Plus className="h-4 w-4" /> Adicionar outra cor
            </button>
            <span className="text-sm text-neutral-500">Total em estoque: <strong className="text-neutral-900">{totalStock}</strong> peças</span>
          </div>
        </div>
      </Step>

      {/* 4. VISIBILIDADE ------------------------------------------------ */}
      <Step n={4} title="Mostrar na loja">
        <div className="space-y-3">
          <Toggle name="active" defaultChecked={product?.active ?? true} title="Produto visível na loja" text="Desligue para esconder sem apagar." />
          <Toggle name="featured" defaultChecked={product?.featured ?? false} title="Destaque" text="Aparece entre os primeiros da página inicial e da categoria." />
        </div>

        <details className="mt-6 rounded-xl bg-neutral-50 p-4">
          <summary className="cursor-pointer text-sm font-medium text-neutral-700">Opções avançadas</summary>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="slug" className="adm-label">Endereço da página</label>
              <div className="flex items-center rounded-xl border border-neutral-300 bg-white pl-3 focus-within:border-neutral-900">
                <span className="text-sm text-neutral-400">/produto/</span>
                <input
                  id="slug"
                  name="slug"
                  value={slug}
                  maxLength={120}
                  onChange={(e) => {
                    setSlugTouched(true)
                    setSlug(slugify(e.target.value))
                  }}
                  className="min-h-11 w-full rounded-r-xl bg-transparent px-1 text-[15px] outline-none"
                />
              </div>
            </div>
            <div>
              <label htmlFor="sort" className="adm-label">Posição na lista</label>
              <input id="sort" name="sort" type="number" defaultValue={product?.sort ?? 0} className="adm-input max-w-32" />
              <p className="adm-hint">Números menores aparecem antes.</p>
            </div>
            <label className="flex items-center gap-2 text-sm md:col-span-2">
              <input type="checkbox" name="is_combo" defaultChecked={product?.is_combo ?? false} className="h-4 w-4 accent-neutral-900" />
              É um look completo (combo de várias peças)
            </label>
            <div className="md:col-span-2">
              <label htmlFor="combo_items" className="adm-label">Peças do combo (uma por linha)</label>
              <textarea id="combo_items" name="combo_items" rows={3} defaultValue={product?.combo_items.join('\n') ?? ''} className="adm-input" />
            </div>
          </div>
        </details>
      </Step>

      {/* Barra de salvar -------------------------------------------------- */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-4 py-3 md:px-8">
          <p role="alert" className={`min-w-0 text-sm ${error ? 'font-medium text-red-700' : 'text-neutral-500'}`}>
            {error ?? (product ? 'As mudanças só valem depois de salvar.' : 'Confira as 4 etapas e salve.')}
          </p>
          <button type="submit" disabled={pending} className="adm-btn shrink-0 px-8">
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Salvando…
              </>
            ) : product ? (
              'Salvar alterações'
            ) : (
              'Cadastrar produto'
            )}
          </button>
        </div>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------------
function Step({ id, n, title, text, children }: { id?: string; n: number; title: string; text?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="adm-card scroll-mt-6 p-5 md:p-7">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white">{n}</span>
        <div>
          <h2 className="adm-h2">{title}</h2>
          {text && <p className="adm-muted mt-0.5 max-w-2xl">{text}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

function PhotoImg({ photo, sizes }: { photo: Photo; sizes: string }) {
  if (photo.kind === 'url') return <Image src={photo.url} alt="" fill sizes={sizes} className="object-cover" />
  // eslint-disable-next-line @next/next/no-img-element -- pré-visualização local (blob:), ainda não enviada
  return <img src={photo.preview} alt="" className="absolute inset-0 h-full w-full object-cover" />
}

function PhotoSlot({ label, hint, photo, required = false, onPick, onRemove }: { label: string; hint: string; photo: Photo | null; required?: boolean; onPick: (f: FileList | null) => void; onRemove: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div>
      <p className="adm-label">
        {label} {!required && <span className="font-normal text-neutral-400">(opcional)</span>}
      </p>
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-neutral-100 ring-1 ring-neutral-200">
        {photo ? (
          <>
            <PhotoImg photo={photo} sizes="280px" />
            <div className="absolute inset-x-2 bottom-2 flex gap-2">
              <button type="button" onClick={() => input.current?.click()} className="flex-1 rounded-lg bg-white/95 py-2 text-sm font-medium shadow-sm hover:bg-white">Trocar</button>
              <button type="button" aria-label={`Remover ${label.toLowerCase()}`} onClick={onRemove} className="rounded-lg bg-white/95 px-3 text-neutral-700 shadow-sm hover:bg-white hover:text-red-700">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </>
        ) : (
          <button type="button" onClick={() => input.current?.click()} className={`flex h-full w-full flex-col items-center justify-center gap-2 border-2 border-dashed p-3 text-center transition ${required ? 'border-neutral-400' : 'border-neutral-300'} rounded-2xl text-neutral-500 hover:border-neutral-600 hover:text-neutral-800`}>
            <ImagePlus className="h-7 w-7" />
            <span className="text-sm font-medium">Escolher foto</span>
            <span className="text-xs">{hint}</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => { onPick(e.target.files); e.target.value = '' }} />
    </div>
  )
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="rounded-md bg-white/95 p-1.5 shadow-sm hover:bg-white disabled:opacity-30">
      {children}
    </button>
  )
}

function Money({ id, name, value, onChange, placeholder }: { id: string; name: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="flex items-center rounded-xl border border-neutral-300 bg-white pl-3 focus-within:border-neutral-900 focus-within:ring-4 focus-within:ring-neutral-900/5">
      <span className="text-sm text-neutral-500">R$</span>
      <input id={id} name={name} value={value} inputMode="decimal" placeholder={placeholder} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, '').slice(0, 12))} className="min-h-11 w-full rounded-r-xl bg-transparent px-2 text-[15px] tabular-nums outline-none" />
    </div>
  )
}

function Toggle({ name, defaultChecked, title, text }: { name: string; defaultChecked: boolean; title: string; text: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-neutral-200 p-4 hover:bg-neutral-50">
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-neutral-500">{text}</span>
      </span>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span className="relative h-7 w-12 shrink-0 rounded-full bg-neutral-300 transition peer-checked:bg-emerald-600 peer-focus-visible:ring-4 peer-focus-visible:ring-neutral-900/10 after:absolute after:top-1 after:left-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
    </label>
  )
}

function OtherSize({ onAdd }: { onAdd: (s: string) => void }) {
  const [v, setV] = useState('')
  const add = () => {
    const s = v.trim().toUpperCase().slice(0, 12)
    if (s) onAdd(s)
    setV('')
  }
  return (
    <span className="inline-flex items-center gap-1">
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            add()
          }
        }}
        placeholder="Outro"
        aria-label="Outro tamanho"
        className="h-9 w-20 rounded-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-900"
      />
      <button type="button" onClick={add} aria-label="Adicionar tamanho" className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 hover:bg-neutral-200">
        <Plus className="h-4 w-4" />
      </button>
    </span>
  )
}
