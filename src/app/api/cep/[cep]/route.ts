import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { ipFromHeaders, rateLimit } from '@/lib/rate-limit'

const viaCep = z.object({
  logradouro: z.string().optional(),
  bairro: z.string().optional(),
  localidade: z.string().optional(),
  uf: z.string().optional(),
  erro: z.union([z.boolean(), z.string()]).optional(),
})

const clean = (s: string | undefined, max: number) => (s ?? '').replace(/[<>\u0000-\u001f]/g, '').slice(0, max)

export async function GET(request: NextRequest, { params }: { params: Promise<{ cep: string }> }) {
  const ip = ipFromHeaders(request.headers)
  if (!rateLimit(`cep:${ip}`, 30, 60_000).ok) {
    return NextResponse.json({ error: 'Muitas consultas. Aguarde um instante.' }, { status: 429 })
  }
  const { cep } = await params
  if (!/^[0-9]{8}$/.test(cep)) return NextResponse.json({ error: 'CEP inválido.' }, { status: 400 })

  try {
    const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { cache: 'no-store', signal: AbortSignal.timeout(5000) })
    if (!res.ok) throw new Error(String(res.status))
    const data = viaCep.parse(await res.json())
    if (data.erro) return NextResponse.json({ error: 'CEP não encontrado.' }, { status: 404 })
    return NextResponse.json(
      {
        street: clean(data.logradouro, 200),
        district: clean(data.bairro, 100),
        city: clean(data.localidade, 100),
        state: /^[A-Z]{2}$/.test(data.uf ?? '') ? data.uf : '',
      },
      { headers: { 'Cache-Control': 'private, max-age=3600' } },
    )
  } catch {
    return NextResponse.json({ error: 'Não foi possível buscar o CEP. Preencha manualmente.' }, { status: 502 })
  }
}
