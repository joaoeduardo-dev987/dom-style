import { z } from 'zod'
import { onlyDigits } from '@/lib/format'

z.config(z.locales.ptBR())

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const

/** Validação oficial dos dígitos verificadores do CPF. */
export function isValidCpf(value: string): boolean {
  const cpf = onlyDigits(value)
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false
  const digits = cpf.split('').map(Number)
  for (const len of [9, 10]) {
    let sum = 0
    for (let i = 0; i < len; i++) sum += digits[i]! * (len + 1 - i)
    const check = ((sum * 10) % 11) % 10
    if (check !== digits[len]) return false
  }
  return true
}

// Remove caracteres de controle e espaços duplicados de textos livres.
const clean = (max: number, min = 1) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(min).max(max))

export const uuid = z.uuid()

export const cartItemsSchema = z
  .array(
    z.object({
      variantId: z.uuid(),
      quantity: z.number().int().min(1).max(10),
    }),
  )
  .min(1)
  .max(20)

export const couponSchema = z
  .string()
  .max(30)
  .transform((s) => s.trim().toUpperCase())
  .pipe(z.union([z.literal(''), z.string().regex(/^[A-Z0-9_-]{3,30}$/)]))

export const shippingSchema = z.enum(['sedex', 'pac', 'retirada'])

/** Endereço: obrigatório só na entrega (na retirada é ignorado). */
export const addressSchema = z.object({
  cep: z
    .string()
    .transform(onlyDigits)
    .pipe(z.string().regex(/^[0-9]{8}$/, 'CEP inválido.')),
  street: clean(200, 2),
  number: clean(20, 1),
  complement: clean(100, 0).optional().default(''),
  district: clean(100, 2),
  city: clean(100, 2),
  state: z.enum(UFS, 'UF inválida.'),
})

export const checkoutSchema = z.object({
  name: clean(120, 3).refine((s) => s.split(' ').length >= 2, 'Informe nome e sobrenome.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email('E-mail inválido.')),
  phone: z
    .string()
    .transform(onlyDigits)
    .pipe(z.string().regex(/^[1-9]{2}9?[0-9]{8}$/, 'Celular inválido.')),
  cpf: z
    .string()
    .transform(onlyDigits)
    .refine(isValidCpf, 'CPF inválido.'),
  shipping: shippingSchema,
  coupon: couponSchema.optional().default(''),
  items: cartItemsSchema,
  // Campo-isca invisível: robôs preenchem, pessoas não.
  website: z.string().max(0).optional().default(''),
})

export type CheckoutInput = z.input<typeof checkoutSchema>

/** Token público do pedido: 32 bytes em base64url = 43 caracteres. */
export const orderTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/)

export const slugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(120)

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Dados inválidos.'
}
