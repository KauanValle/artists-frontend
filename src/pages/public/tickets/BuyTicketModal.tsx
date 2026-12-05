import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { toast } from 'sonner'
import { CheckCircle2, ChevronDown, CreditCard, Loader2, ShoppingCart, Tag, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatMoney } from '@/lib/utils'
import { ticketOrdersApi, publicCouponsApi, type EventTicket, type TicketOrder, type CouponValidation } from '@/services'
import { extractApiError } from '@/services/api'

const MAX_PER_ORDER = 10

export const onlyDigits = (v: string) => v.replace(/\D/g, '')

export function maskPhone(v: string): string {
  const d = onlyDigits(v).slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export function maskCpf(v: string): string {
  const d = onlyDigits(v).slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

/** Valida os dígitos verificadores do CPF (mesma regra do backend). */
export function isValidCpf(value: string): boolean {
  const cpf = onlyDigits(value)
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false
  for (let t = 9; t < 11; t++) {
    let sum = 0
    for (let i = 0; i < t; i++) sum += Number(cpf[i]) * (t + 1 - i)
    if (((sum * 10) % 11) % 10 !== Number(cpf[t])) return false
  }
  return true
}

// ── DDI list (most common first, then alphabetical) ─────────────────
interface CountryCode { code: string; country: string; flag: string }
const COUNTRY_CODES: CountryCode[] = [
  { code: '55', country: 'Brasil', flag: '🇧🇷' },
  { code: '1', country: 'Estados Unidos / Canadá', flag: '🇺🇸' },
  { code: '351', country: 'Portugal', flag: '🇵🇹' },
  { code: '54', country: 'Argentina', flag: '🇦🇷' },
  { code: '56', country: 'Chile', flag: '🇨🇱' },
  { code: '57', country: 'Colômbia', flag: '🇨🇴' },
  { code: '58', country: 'Venezuela', flag: '🇻🇪' },
  { code: '591', country: 'Bolívia', flag: '🇧🇴' },
  { code: '595', country: 'Paraguai', flag: '🇵🇾' },
  { code: '598', country: 'Uruguai', flag: '🇺🇾' },
  { code: '593', country: 'Equador', flag: '🇪🇨' },
  { code: '51', country: 'Peru', flag: '🇵🇪' },
  { code: '52', country: 'México', flag: '🇲🇽' },
  { code: '33', country: 'França', flag: '🇫🇷' },
  { code: '34', country: 'Espanha', flag: '🇪🇸' },
  { code: '39', country: 'Itália', flag: '🇮🇹' },
  { code: '44', country: 'Reino Unido', flag: '🇬🇧' },
  { code: '49', country: 'Alemanha', flag: '🇩🇪' },
  { code: '81', country: 'Japão', flag: '🇯🇵' },
  { code: '82', country: 'Coreia do Sul', flag: '🇰🇷' },
  { code: '86', country: 'China', flag: '🇨🇳' },
  { code: '91', country: 'Índia', flag: '🇮🇳' },
  { code: '61', country: 'Austrália', flag: '🇦🇺' },
  { code: '27', country: 'África do Sul', flag: '🇿🇦' },
  { code: '7', country: 'Rússia', flag: '🇷🇺' },
  { code: '20', country: 'Egito', flag: '🇪🇬' },
  { code: '30', country: 'Grécia', flag: '🇬🇷' },
  { code: '31', country: 'Países Baixos', flag: '🇳🇱' },
  { code: '32', country: 'Bélgica', flag: '🇧🇪' },
  { code: '36', country: 'Hungria', flag: '🇭🇺' },
  { code: '40', country: 'Romênia', flag: '🇷🇴' },
  { code: '41', country: 'Suíça', flag: '🇨🇭' },
  { code: '43', country: 'Áustria', flag: '🇦🇹' },
  { code: '45', country: 'Dinamarca', flag: '🇩🇰' },
  { code: '46', country: 'Suécia', flag: '🇸🇪' },
  { code: '47', country: 'Noruega', flag: '🇳🇴' },
  { code: '48', country: 'Polônia', flag: '🇵🇱' },
  { code: '53', country: 'Cuba', flag: '🇨🇺' },
  { code: '60', country: 'Malásia', flag: '🇲🇾' },
  { code: '62', country: 'Indonésia', flag: '🇮🇩' },
  { code: '63', country: 'Filipinas', flag: '🇵🇭' },
  { code: '64', country: 'Nova Zelândia', flag: '🇳🇿' },
  { code: '65', country: 'Singapura', flag: '🇸🇬' },
  { code: '66', country: 'Tailândia', flag: '🇹🇭' },
  { code: '90', country: 'Turquia', flag: '🇹🇷' },
  { code: '92', country: 'Paquistão', flag: '🇵🇰' },
  { code: '93', country: 'Afeganistão', flag: '🇦🇫' },
  { code: '94', country: 'Sri Lanka', flag: '🇱🇰' },
  { code: '212', country: 'Marrocos', flag: '🇲🇦' },
  { code: '213', country: 'Argélia', flag: '🇩🇿' },
  { code: '216', country: 'Tunísia', flag: '🇹🇳' },
  { code: '234', country: 'Nigéria', flag: '🇳🇬' },
  { code: '254', country: 'Quênia', flag: '🇰🇪' },
  { code: '353', country: 'Irlanda', flag: '🇮🇪' },
  { code: '354', country: 'Islândia', flag: '🇮🇸' },
  { code: '358', country: 'Finlândia', flag: '🇫🇮' },
  { code: '370', country: 'Lituânia', flag: '🇱🇹' },
  { code: '371', country: 'Letônia', flag: '🇱🇻' },
  { code: '372', country: 'Estônia', flag: '🇪🇪' },
  { code: '380', country: 'Ucrânia', flag: '🇺🇦' },
  { code: '852', country: 'Hong Kong', flag: '🇭🇰' },
  { code: '853', country: 'Macau', flag: '🇲🇴' },
  { code: '855', country: 'Camboja', flag: '🇰🇭' },
  { code: '880', country: 'Bangladesh', flag: '🇧🇩' },
  { code: '886', country: 'Taiwan', flag: '🇹🇼' },
  { code: '960', country: 'Maldivas', flag: '🇲🇻' },
  { code: '961', country: 'Líbano', flag: '🇱🇧' },
  { code: '962', country: 'Jordânia', flag: '🇯🇴' },
  { code: '964', country: 'Iraque', flag: '🇮🇶' },
  { code: '966', country: 'Arábia Saudita', flag: '🇸🇦' },
  { code: '971', country: 'Emirados Árabes', flag: '🇦🇪' },
  { code: '972', country: 'Israel', flag: '🇮🇱' },
  { code: '974', country: 'Catar', flag: '🇶🇦' },
  { code: '994', country: 'Azerbaijão', flag: '🇦🇿' },
]

const brSchema = z.object({
  fullName: z
    .string().trim().min(3, 'Informe o nome completo').max(200, 'Máximo de 200 caracteres')
    .refine((v) => v.split(/\s+/).filter(Boolean).length >= 2, 'Informe nome e sobrenome'),
  phone: z.string().refine((v) => [10, 11].includes(onlyDigits(v).length), 'Telefone inválido (DDD + número)'),
  email: z.string().trim().min(1, 'Informe o e-mail').email('E-mail inválido').max(200, 'Máximo de 200 caracteres'),
  cpf: z.string().refine(isValidCpf, 'CPF inválido'),
  quantity: z
    .number({ invalid_type_error: 'Informe a quantidade', required_error: 'Informe a quantidade' })
    .int('Use um número inteiro').min(1, 'Mínimo de 1 ingresso').max(MAX_PER_ORDER, `Máximo de ${MAX_PER_ORDER} ingressos por compra`),
})

const foreignerSchema = z.object({
  fullName: z
    .string().trim().min(3, 'Informe o nome completo').max(200, 'Máximo de 200 caracteres')
    .refine((v) => v.split(/\s+/).filter(Boolean).length >= 2, 'Informe nome e sobrenome'),
  phone: z.string().refine((v) => onlyDigits(v).length >= 4, 'Telefone inválido'),
  email: z.string().trim().min(1, 'Informe o e-mail').email('E-mail inválido').max(200, 'Máximo de 200 caracteres'),
  cpf: z.string().optional(),
  quantity: z
    .number({ invalid_type_error: 'Informe a quantidade', required_error: 'Informe a quantidade' })
    .int('Use um número inteiro').min(1, 'Mínimo de 1 ingresso').max(MAX_PER_ORDER, `Máximo de ${MAX_PER_ORDER} ingressos por compra`),
})

type BrFormData = z.infer<typeof brSchema>
type ForeignerFormData = z.infer<typeof foreignerSchema>
type FormData = BrFormData | ForeignerFormData

const EMPTY: BrFormData = { fullName: '', phone: '', email: '', cpf: '', quantity: 1 }

interface BuyTicketModalProps {
  eventId: string
  ticket: EventTicket | null
  onOpenChange: (open: boolean) => void
}

/** Dados do comprador + quantidade. O pagamento entra na próxima etapa. */
export function BuyTicketModal({ eventId, ticket, onOpenChange }: BuyTicketModalProps) {
  const qc = useQueryClient()
  const open = ticket !== null
  const maxQty = ticket ? Math.max(1, Math.min(MAX_PER_ORDER, ticket.available)) : MAX_PER_ORDER

  const [isForeigner, setIsForeigner] = useState(false)
  const [countryCode, setCountryCode] = useState('55')
  const [ddiOpen, setDdiOpen] = useState(false)
  const [ddiSearch, setDdiSearch] = useState('')

  // Coupon state
  const [couponCode, setCouponCode] = useState('')
  const [couponValidation, setCouponValidation] = useState<CouponValidation | null>(null)
  const [couponLoading, setCouponLoading] = useState(false)
  const [couponError, setCouponError] = useState('')

  const schema = useMemo(() => (isForeigner ? foreignerSchema : brSchema), [isForeigner])

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    clearErrors,
    formState: { errors },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } = useForm<BrFormData>({ resolver: zodResolver(schema) as any, defaultValues: EMPTY })

  const mutation = useMutation({
    mutationFn: async (data: BrFormData) =>
      (
        await ticketOrdersApi.create(eventId, {
          eventTicketId: ticket!.id,
          fullName: data.fullName,
          phone: onlyDigits(data.phone),
          email: data.email,
          cpf: isForeigner ? '' : onlyDigits(data.cpf ?? ''),
          quantity: data.quantity,
          countryCode,
          isForeigner,
          couponCode: couponValidation ? couponCode.trim().toUpperCase() : undefined,
        })
      ).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ticket-event-public', eventId] })
    },
    onError: (e) => toast.error(extractApiError(e)),
  })

  // Passo 2: com o pedido criado, gera o checkout do InfinityPay.
  const checkout = useMutation({
    mutationFn: async (orderId: string) => (await ticketOrdersApi.checkout(eventId, orderId)).data,
  })

  useEffect(() => {
    if (open) {
      reset(EMPTY)
      mutation.reset()
      checkout.reset()
      setIsForeigner(false)
      setCountryCode('55')
      setDdiOpen(false)
      setDdiSearch('')
      setCouponCode('')
      setCouponValidation(null)
      setCouponLoading(false)
      setCouponError('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reset])

  const orderId = mutation.data?.id
  useEffect(() => {
    if (orderId) checkout.mutate(orderId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId])

  const qty = watch('quantity')
  const originalTotal = ticket && Number.isFinite(qty) && qty > 0 ? ticket.buyerPrice * qty : null
  const total = couponValidation?.discountedTotal != null ? couponValidation.discountedTotal : originalTotal
  const discountAmount = couponValidation && originalTotal != null ? originalTotal - (couponValidation.discountedTotal ?? originalTotal) : 0
  const err = (msg?: string) => (msg ? <p className="text-xs text-destructive">{msg}</p> : null)
  const order: TicketOrder | undefined = mutation.data

  const selectedDdi = COUNTRY_CODES.find((c) => c.code === countryCode) ?? COUNTRY_CODES[0]

  const filteredDdi = useMemo(() => {
    if (!ddiSearch.trim()) return COUNTRY_CODES
    const q = ddiSearch.toLowerCase()
    return COUNTRY_CODES.filter((c) => c.country.toLowerCase().includes(q) || c.code.includes(q))
  }, [ddiSearch])

  const handleForeignerToggle = () => {
    setIsForeigner((prev) => {
      const next = !prev
      if (next) {
        setCountryCode('1') // default to US for foreigners
        setValue('cpf', '')
        clearErrors('cpf')
      } else {
        setCountryCode('55')
      }
      setValue('phone', '')
      clearErrors('phone')
      return next
    })
  }

  const handleValidateCoupon = async () => {
    const code = couponCode.trim().toUpperCase()
    if (!code || !ticket) return
    setCouponLoading(true)
    setCouponError('')
    setCouponValidation(null)
    try {
      const res = await publicCouponsApi.validate(eventId, code, qty || 1, ticket.id)
      if (res.data.valid) {
        setCouponValidation(res.data)
        setCouponError('')
      } else {
        setCouponError(res.data.message ?? 'Cupom inválido')
        setCouponValidation(null)
      }
    } catch (e) {
      setCouponError(extractApiError(e))
      setCouponValidation(null)
    } finally {
      setCouponLoading(false)
    }
  }

  const handleRemoveCoupon = () => {
    setCouponCode('')
    setCouponValidation(null)
    setCouponError('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        {order ? (
          <div className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-primary" /> Pagamento
              </DialogTitle>
              <DialogDescription>Confira o pedido e siga para o pagamento seguro no InfinityPay.</DialogDescription>
            </DialogHeader>

            <div className="space-y-1.5 rounded-xl border border-border/50 bg-background/40 p-4 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Ingresso</span>
                <span className="text-right font-medium">
                  {order.quantity}x {order.ticketTitle}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Comprador</span>
                <span className="text-right font-medium">{order.buyerName}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">E-mail</span>
                <span className="text-right font-medium">{order.buyerEmail}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between gap-3 text-emerald-400">
                  <span className="text-muted-foreground flex items-center gap-1"><Tag className="h-3 w-3" /> Desconto</span>
                  <span className="font-medium">-{formatMoney(order.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between gap-3 border-t border-border/50 pt-2 text-base font-bold">
                <span>Total</span>
                <span>{order.totalAmount === 0 ? 'Gratuito' : formatMoney(order.totalAmount)}</span>
              </div>
            </div>

            {checkout.isPending || checkout.isIdle ? (
              <div className="flex items-center justify-center gap-2 py-3 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Gerando o checkout...
              </div>
            ) : checkout.isError ? (
              <div className="space-y-3">
                <p className="text-sm text-destructive">{extractApiError(checkout.error)}</p>
                <Button className="w-full" variant="outline" onClick={() => checkout.mutate(order.id)}>
                  Tentar novamente
                </Button>
              </div>
            ) : checkout.data?.paid ? (
              <div className="space-y-3 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
                <p className="text-sm text-muted-foreground">
                  Ingresso garantido! Enviaremos os detalhes para <span className="font-medium text-foreground">{order.buyerEmail}</span>.
                </p>
                <Button className="w-full" onClick={() => onOpenChange(false)}>
                  Fechar
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <Button className="w-full gap-2" onClick={() => window.location.assign(checkout.data!.checkoutUrl!)}>
                  <CreditCard className="h-4 w-4" /> Ir para o pagamento
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  Os ingressos ficam reservados por 30 minutos enquanto o pagamento não é confirmado.
                </p>
              </div>
            )}
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-primary" /> Comprar ingresso
              </DialogTitle>
              <DialogDescription>
                {ticket?.title} · {ticket ? (ticket.buyerPrice === 0 ? 'Gratuito' : formatMoney(ticket.buyerPrice)) : ''}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="by-name">
                  {isForeigner ? 'Full name / Nome completo' : 'Nome completo'}
                </Label>
                <Input id="by-name" autoComplete="name" placeholder={isForeigner ? 'Your full name' : 'Seu nome completo'} {...register('fullName')} />
                {err(errors.fullName?.message)}
              </div>

              <div className={`grid gap-3 ${isForeigner ? '' : 'sm:grid-cols-2'}`}>
                <div className="space-y-1.5">
                  <Label htmlFor="by-phone">
                    {isForeigner ? 'Phone / Telefone' : 'Telefone'}
                  </Label>
                  <div className="flex gap-1.5">
                    {/* DDI selector */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setDdiOpen(!ddiOpen)}
                        className="flex h-9 min-w-[90px] items-center gap-1 rounded-md border border-input bg-card px-2.5 text-sm transition-colors hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <span>{selectedDdi.flag}</span>
                        <span className="font-medium">+{selectedDdi.code}</span>
                        <ChevronDown className="ml-auto h-3.5 w-3.5 text-muted-foreground" />
                      </button>
                      {ddiOpen && (
                        <div className="absolute left-0 top-full z-50 mt-1 max-h-56 w-72 overflow-hidden rounded-lg border border-border bg-card shadow-xl">
                          <div className="border-b border-border p-1.5">
                            <input
                              type="text"
                              value={ddiSearch}
                              onChange={(e) => setDdiSearch(e.target.value)}
                              placeholder="Buscar país..."
                              className="h-8 w-full rounded-md border border-input bg-secondary px-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
                              autoFocus
                            />
                          </div>
                          <ul className="max-h-44 overflow-y-auto py-1">
                            {filteredDdi.map((c) => (
                              <li key={c.code}>
                                <button
                                  type="button"
                                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-sm transition-colors hover:bg-secondary ${c.code === countryCode ? 'bg-secondary font-medium text-primary' : ''}`}
                                  onClick={() => {
                                    setCountryCode(c.code)
                                    setDdiOpen(false)
                                    setDdiSearch('')
                                    setValue('phone', '')
                                  }}
                                >
                                  <span>{c.flag}</span>
                                  <span className="flex-1 text-left">{c.country}</span>
                                  <span className="text-muted-foreground">+{c.code}</span>
                                </button>
                              </li>
                            ))}
                            {filteredDdi.length === 0 && (
                              <li className="px-3 py-2 text-center text-xs text-muted-foreground">Nenhum país encontrado</li>
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                    <Input
                      id="by-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      className="flex-1"
                      placeholder={countryCode === '55' ? '(11) 99999-9999' : '000 000 0000'}
                      {...register('phone', {
                        onChange: (e) => {
                          if (countryCode === '55') {
                            setValue('phone', maskPhone(e.target.value))
                          } else {
                            // Internacional: apenas dígitos
                            setValue('phone', onlyDigits(e.target.value).slice(0, 15))
                          }
                        },
                      })}
                    />
                  </div>
                  {err(errors.phone?.message)}
                </div>
                {!isForeigner && (
                  <div className="space-y-1.5">
                    <Label htmlFor="by-cpf">CPF</Label>
                    <Input
                      id="by-cpf"
                      inputMode="numeric"
                      placeholder="000.000.000-00"
                      {...register('cpf', { onChange: (e) => setValue('cpf', maskCpf(e.target.value)) })}
                    />
                    {err(errors.cpf?.message)}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="by-email">E-mail</Label>
                <Input id="by-email" type="email" autoComplete="email" placeholder={isForeigner ? 'you@email.com' : 'voce@email.com'} {...register('email')} />
                {err(errors.email?.message)}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="by-qty">
                    {isForeigner ? 'Tickets / Quantidade' : 'Quantidade de ingressos'}
                  </Label>
                  <Input
                    id="by-qty"
                    type="number"
                    min={1}
                    max={maxQty}
                    step={1}
                    {...register('quantity', { valueAsNumber: true })}
                  />
                  {err(errors.quantity?.message)}
                </div>
                <div className="space-y-1.5">
                  <Label>Total</Label>
                  <div className="flex min-h-9 items-center rounded-md border border-primary/30 bg-primary/5 px-3 text-sm font-semibold">
                    {total === null ? '—' : total === 0 ? 'Gratuito' : (
                      <span className="flex items-center gap-2">
                        {discountAmount > 0 && (
                          <span className="text-muted-foreground line-through text-xs">{formatMoney(originalTotal!)}</span>
                        )}
                        <span>{formatMoney(total)}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Cupom de desconto */}
              <div className="space-y-1.5">
                <Label>{isForeigner ? 'Discount coupon' : 'Cupom de desconto'}</Label>
                {couponValidation ? (
                  <div className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm">
                    <Tag className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span className="flex-1 text-emerald-400 font-medium">
                      {couponCode.toUpperCase()} — {couponValidation.discountType === 'Percentage' ? `${couponValidation.discountValue}% off` : `${formatMoney(couponValidation.discountValue ?? 0)} off`}
                    </span>
                    <button type="button" onClick={handleRemoveCoupon} className="text-muted-foreground hover:text-foreground transition-colors">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-1.5">
                    <Input
                      placeholder={isForeigner ? 'Enter coupon code' : 'Digite o código do cupom'}
                      value={couponCode}
                      onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setCouponError('') }}
                      className="flex-1 uppercase"
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleValidateCoupon() } }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 px-3"
                      disabled={!couponCode.trim() || couponLoading}
                      onClick={handleValidateCoupon}
                    >
                      {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : (isForeigner ? 'Apply' : 'Aplicar')}
                    </Button>
                  </div>
                )}
                {couponError && <p className="text-xs text-destructive">{couponError}</p>}
              </div>

              {/* Toggle estrangeiro */}
              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground transition-colors hover:text-foreground">
                <button
                  type="button"
                  onClick={handleForeignerToggle}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background ${isForeigner ? 'border-primary bg-primary' : 'border-input bg-secondary'}`}
                >
                  <span className={`pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${isForeigner ? 'translate-x-4' : 'translate-x-0.5'}`} />
                </button>
                <span>Sou estrangeiro / <span className="opacity-70">I&apos;m a foreigner</span></span>
              </label>

              <div className="flex flex-col-reverse justify-end gap-2 pt-1 sm:flex-row">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  {isForeigner ? 'Cancel' : 'Cancelar'}
                </Button>
                <Button type="submit" disabled={mutation.isPending} className="gap-2">
                  {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isForeigner ? 'Complete purchase' : 'Finalizar pagamento'}
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
