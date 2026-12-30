'use client'

import Image from 'next/image'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

const ZOOM = 2.2

export function Gallery({ images, name, badge }: { images: string[]; name: string; badge: string | null }) {
  const [active, setActive] = useState(0)
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null)
  const [lightbox, setLightbox] = useState(false)
  const frame = useRef<HTMLButtonElement>(null)
  const current = images[active] ?? images[0]
  const gold = !!badge && /%|COMBO/i.test(badge)
  const count = images.length

  const go = useCallback((dir: 1 | -1) => setActive((i) => (i + dir + count) % count), [count])

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !frame.current) return
    const r = frame.current.getBoundingClientRect()
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
  }

  useEffect(() => {
    if (!lightbox) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(false)
      if (e.key === 'ArrowRight' && count > 1) go(1)
      if (e.key === 'ArrowLeft' && count > 1) go(-1)
    }
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [lightbox, count, go])

  return (
    <>
      <div className="flex flex-col-reverse gap-gutter-sm md:grid md:grid-cols-12 md:gap-gutter-md">
        {count > 1 && (
          <div className="scrollbar-none flex gap-gutter-sm overflow-x-auto md:col-span-2 md:flex-col">
            {images.map((src, i) => (
              <button
                key={src + i}
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Ver foto ${i + 1} de ${count}`}
                aria-current={i === active}
                className={`relative aspect-[3/4] w-20 shrink-0 overflow-hidden md:w-full ${i === active ? 'border-2 border-matte-black' : 'border border-outline-variant'}`}
              >
                <Image src={src} alt="" fill sizes="160px" quality={90} className="object-cover" />
              </button>
            ))}
          </div>
        )}
        <div className={`relative ${count > 1 ? 'md:col-span-10' : 'md:col-span-12'}`}>
          <button
            ref={frame}
            type="button"
            onClick={() => setLightbox(true)}
            onPointerMove={onMove}
            onPointerLeave={() => setZoom(null)}
            aria-label={`Ampliar foto de ${name}`}
            className="relative block aspect-[3/4] w-full cursor-zoom-in overflow-hidden bg-surface-container"
          >
            {current && (
              <Image
                src={current}
                alt={name}
                fill
                preload
                // Alta resolução: comporta o zoom de 2,2× sem perder nitidez.
                sizes="(min-width: 1024px) 100vw, 100vw"
                quality={95}
                className="object-cover transition-transform duration-200 ease-out"
                style={zoom ? { transform: `scale(${ZOOM})`, transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
              />
            )}
          </button>
          {badge && (
            <span className={`pointer-events-none absolute top-gutter-md left-gutter-md px-gutter-sm py-gutter-xs font-label text-label-sm uppercase ${gold ? 'bg-gold text-matte-black' : 'bg-matte-black text-cream'}`}>
              {badge}
            </span>
          )}
          {count > 1 && (
            <span className="pointer-events-none absolute right-gutter-md bottom-gutter-md bg-matte-black/70 px-gutter-sm py-gutter-xs font-label text-label-sm text-cream md:hidden">
              {active + 1}/{count}
            </span>
          )}
        </div>
      </div>

      {lightbox && current && (
        <div role="dialog" aria-modal="true" aria-label={`Fotos de ${name}`} className="fixed inset-0 z-[100] flex items-center justify-center bg-matte-black/95">
          <button type="button" onClick={() => setLightbox(false)} aria-label="Fechar" className="absolute top-gutter-md right-gutter-md z-10 flex h-12 w-12 items-center justify-center text-cream hover:text-gold">
            <X className="h-7 w-7" />
          </button>
          {count > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} aria-label="Foto anterior" className="absolute left-gutter-xs z-10 flex h-14 w-14 items-center justify-center text-cream hover:text-gold md:left-gutter-md">
                <ChevronLeft className="h-9 w-9" />
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Próxima foto" className="absolute right-gutter-xs z-10 flex h-14 w-14 items-center justify-center text-cream hover:text-gold md:right-gutter-md">
                <ChevronRight className="h-9 w-9" />
              </button>
            </>
          )}
          <div className="relative h-[92vh] w-[96vw]" onClick={() => setLightbox(false)}>
            <Image src={current} alt={name} fill sizes="100vw" quality={95} className="object-contain" />
          </div>
          {count > 1 && (
            <span className="absolute bottom-gutter-md font-label text-label-md text-cream">
              {active + 1} / {count}
            </span>
          )}
        </div>
      )}
    </>
  )
}
