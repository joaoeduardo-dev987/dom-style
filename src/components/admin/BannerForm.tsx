'use client'

import Image from 'next/image'
import { CheckCircle2, ImagePlus, Loader2 } from 'lucide-react'
import { startTransition, useActionState, useRef, useState } from 'react'
import { saveBannerAction } from '@/app/admin/actions'
import type { Banner } from '@/lib/types'

export type LinkOption = { value: string; label: string }

type Pick = { file: File; preview: string } | null

export function BannerForm({ banner, slot, links }: { banner: Banner | null; slot: Banner['slot']; links: LinkOption[] }) {
  const [state, dispatch, pending] = useActionState(saveBannerAction, null)
  const [desktop, setDesktop] = useState<Pick>(null)
  const [mobile, setMobile] = useState<Pick>(null)
  const [removeMobile, setRemoveMobile] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const link = banner?.link ?? '/loja'
  const options = links.some((l) => l.value === link) ? links : [{ value: link, label: link }, ...links]

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    if (!desktop && !banner?.image_desktop) {
      setError('Coloque a imagem do banner.')
      return
    }
    const fd = new FormData(e.currentTarget)
    if (desktop) fd.set('image_desktop_file', desktop.file)
    if (mobile) fd.set('image_mobile_file', mobile.file)
    else if (removeMobile) fd.set('image_mobile_remove', 'sim')
    startTransition(() => dispatch(fd))
  }

  const msg = error ?? state?.error

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <input type="hidden" name="slot" value={slot} />
      <div className="space-y-4 lg:col-span-3">
        <ImagePicker
          label="Imagem (computador)"
          hint="Horizontal, de preferência 1920 × 800 px ou maior."
          ratio="aspect-[12/5]"
          current={banner?.image_desktop ?? null}
          picked={desktop}
          onPick={(p) => setDesktop(p)}
          onError={setError}
        />
        <ImagePicker
          label="Imagem (celular)"
          optional
          hint="Em pé, 1080 × 1350 px. Sem ela, o celular usa a imagem do computador."
          ratio="aspect-[4/5] max-w-[200px]"
          current={removeMobile ? null : (banner?.image_mobile ?? null)}
          picked={mobile}
          onPick={(p) => {
            setMobile(p)
            setRemoveMobile(false)
          }}
          onRemove={() => {
            setMobile(null)
            setRemoveMobile(true)
          }}
          onError={setError}
        />
      </div>

      <div className="space-y-4 lg:col-span-2">
        <div>
          <label htmlFor={`title-${slot}`} className="adm-label">Título</label>
          <input id={`title-${slot}`} name="title" defaultValue={banner?.title ?? ''} maxLength={80} placeholder="Ex.: Coleção de verão" className="adm-input" />
        </div>
        <div>
          <label htmlFor={`subtitle-${slot}`} className="adm-label">Texto menor <span className="font-normal text-neutral-400">(opcional)</span></label>
          <textarea id={`subtitle-${slot}`} name="subtitle" defaultValue={banner?.subtitle ?? ''} maxLength={160} rows={2} className="adm-input" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`button-${slot}`} className="adm-label">Texto do botão</label>
            <input id={`button-${slot}`} name="button_label" defaultValue={banner?.button_label ?? ''} maxLength={30} placeholder="Ex.: Ver agora" className="adm-input" />
          </div>
          <div>
            <label htmlFor={`link-${slot}`} className="adm-label">Ao clicar, vai para</label>
            <select id={`link-${slot}`} name="link" defaultValue={link} className="adm-input">
              {options.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={banner?.active ?? true} className="h-4 w-4 accent-neutral-900" />
          Mostrar este banner na loja
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button type="submit" disabled={pending} className="adm-btn">
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Salvando…
              </>
            ) : (
              'Salvar banner'
            )}
          </button>
          {msg ? (
            <p role="alert" className="text-sm font-medium text-red-700">{msg}</p>
          ) : (
            state?.ok &&
            !pending && (
              <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Banner salvo
              </p>
            )
          )}
        </div>
      </div>
    </form>
  )
}

function ImagePicker({
  label,
  hint,
  ratio,
  current,
  picked,
  optional = false,
  onPick,
  onRemove,
  onError,
}: {
  label: string
  hint: string
  ratio: string
  current: string | null
  picked: Pick
  optional?: boolean
  onPick: (p: Pick) => void
  onRemove?: () => void
  onError: (msg: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const has = picked || current
  return (
    <div>
      <p className="adm-label">
        {label} {optional && <span className="font-normal text-neutral-400">(opcional)</span>}
      </p>
      <div className={`relative overflow-hidden rounded-2xl bg-neutral-100 ring-1 ring-neutral-200 ${ratio}`}>
        {picked ? (
          // eslint-disable-next-line @next/next/no-img-element -- pré-visualização local (blob:)
          <img src={picked.preview} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : current ? (
          <Image src={current} alt="" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-300 text-neutral-500 hover:border-neutral-600 hover:text-neutral-800">
            <ImagePlus className="h-7 w-7" />
            <span className="text-sm font-medium">Escolher imagem</span>
          </button>
        )}
        {has && (
          <div className="absolute right-2 bottom-2 flex gap-2">
            <button type="button" onClick={() => input.current?.click()} className="rounded-lg bg-white/95 px-3 py-1.5 text-sm font-medium shadow-sm hover:bg-white">Trocar</button>
            {onRemove && (
              <button type="button" onClick={onRemove} className="rounded-lg bg-white/95 px-3 py-1.5 text-sm text-red-700 shadow-sm hover:bg-white">Remover</button>
            )}
          </div>
        )}
      </div>
      <p className="adm-hint">{hint}</p>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return onError('Use uma imagem JPG, PNG ou WEBP.')
          if (f.size > 5 * 1024 * 1024) return onError('A imagem passa de 5 MB. Exporte em tamanho menor.')
          onPick({ file: f, preview: URL.createObjectURL(f) })
        }}
      />
    </div>
  )
}
