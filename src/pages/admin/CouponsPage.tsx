import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  ArrowLeft,
  CalendarDays,
  Copy,
  Check,
  Loader2,
  Percent,
  Plus,
  Search,
  Tag,
  Trash2,
  DollarSign,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EmptyState } from '@/components/badges'
import { formatMoney } from '@/lib/utils'
import {
  adminTicketEventsApi,
  adminCouponsApi,
  type AdminTicketEvent,
  type DiscountCoupon,
} from '@/services'
import { extractApiError } from '@/services/api'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

/* ── Event selector ─────────────────────────────────────────────── */

function EventSelector({ onSelect }: { onSelect: (e: AdminTicketEvent) => void }) {
  const [search, setSearch] = useState('')
  const { data: events, isLoading } = useQuery({
    queryKey: ['admin-ticket-events'],
    queryFn: async () => (await adminTicketEventsApi.list()).data,
  })

  const filtered = useMemo(() => {
    if (!events) return []
    if (!search.trim()) return events
    const q = search.toLowerCase()
    return events.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.ownerUserName.toLowerCase().includes(q) ||
        e.city.toLowerCase().includes(q),
    )
  }, [events, search])

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Cupons de Desconto</h2>
        <p className="text-sm text-muted-foreground">Selecione um evento para gerenciar seus cupons.</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar evento..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Tag className="h-8 w-8" />} title="Nenhum evento encontrado" />
      ) : (
        <div className="space-y-2">
          {filtered.map((e) => (
            <Card
              key={e.id}
              className="cursor-pointer transition-colors hover:border-primary/50"
              onClick={() => onSelect(e)}
            >
              <CardContent className="flex items-center gap-3 p-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <Tag className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{e.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {e.ownerUserName} · {e.city}/{e.state}
                  </p>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  <p>{e.totalSold}/{e.totalTickets} vendidos</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Coupon manager for a selected event ────────────────────────── */

function CouponManager({ event, onBack }: { event: AdminTicketEvent; onBack: () => void }) {
  const qc = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Form state for create modal
  const [code, setCode] = useState('')
  const [discountType, setDiscountType] = useState<'Percentage' | 'Fixed'>('Percentage')
  const [discountValue, setDiscountValue] = useState('')
  const [maxUses, setMaxUses] = useState('')
  const [expiresAt, setExpiresAt] = useState('')

  const { data: coupons, isLoading } = useQuery({
    queryKey: ['admin-coupons', event.id],
    queryFn: async () => (await adminCouponsApi.list(event.id)).data,
  })

  const createMut = useMutation({
    mutationFn: async () => {
      const payload = {
        ticketEventId: event.id,
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: Number(discountValue),
        maxUses: maxUses.trim() ? Number(maxUses) : null,
        expiresAt: expiresAt.trim() ? new Date(expiresAt).toISOString() : null,
      }
      return (await adminCouponsApi.create(payload)).data
    },
    onSuccess: () => {
      toast.success('Cupom criado com sucesso!')
      void qc.invalidateQueries({ queryKey: ['admin-coupons', event.id] })
      setShowCreate(false)
      resetForm()
    },
    onError: (e) => toast.error(extractApiError(e)),
  })

  const toggleMut = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) =>
      (await adminCouponsApi.update(id, { isActive })).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-coupons', event.id] })
      toast.success('Cupom atualizado!')
    },
    onError: (e) => toast.error(extractApiError(e)),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => adminCouponsApi.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-coupons', event.id] })
      toast.success('Cupom removido!')
    },
    onError: (e) => toast.error(extractApiError(e)),
  })

  const resetForm = () => {
    setCode('')
    setDiscountType('Percentage')
    setDiscountValue('')
    setMaxUses('')
    setExpiresAt('')
  }

  const handleCopy = (text: string, id: string) => {
    void navigator.clipboard.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const fmtDate = (iso: string | null) => {
    if (!iso) return '—'
    return new Date(iso).toLocaleDateString('pt-BR', { dateStyle: 'short' })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold">{event.name}</h2>
          <p className="text-sm text-muted-foreground">Gerenciar cupons de desconto</p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" /> Novo cupom
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !coupons || coupons.length === 0 ? (
        <EmptyState icon={<Tag className="h-8 w-8" />} title="Nenhum cupom criado para este evento" />
      ) : (
        <div className="space-y-2">
          {coupons.map((c) => (
            <Card key={c.id} className={`transition-opacity ${!c.isActive ? 'opacity-60' : ''}`}>
              <CardContent className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-primary/15 px-2 py-0.5 font-mono text-sm font-bold tracking-wider text-primary">
                        {c.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(c.code, c.id)}
                        className="text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {copiedId === c.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                      {!c.isActive && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          INATIVO
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        {c.discountType === 'Percentage' ? (
                          <><Percent className="h-3 w-3" /> {c.discountValue}%</>
                        ) : (
                          <><DollarSign className="h-3 w-3" /> {formatMoney(c.discountValue)}</>
                        )}
                      </span>
                      <span>
                        Usos: {c.usedCount}{c.maxUses != null ? `/${c.maxUses}` : ' (ilimitado)'}
                      </span>
                      {c.expiresAt && (
                        <span className="flex items-center gap-1">
                          <CalendarDays className="h-3 w-3" /> Expira: {fmtDate(c.expiresAt)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title={c.isActive ? 'Desativar' : 'Ativar'}
                      onClick={() => toggleMut.mutate({ id: c.id, isActive: !c.isActive })}
                      disabled={toggleMut.isPending}
                    >
                      {c.isActive ? (
                        <ToggleRight className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <ToggleLeft className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      title="Excluir"
                      onClick={() => {
                        if (confirm('Tem certeza que deseja excluir este cupom?')) deleteMut.mutate(c.id)
                      }}
                      disabled={deleteMut.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create coupon modal */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Tag className="h-5 w-5 text-primary" /> Novo cupom
            </DialogTitle>
            <DialogDescription>Crie um cupom de desconto para "{event.name}"</DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              createMut.mutate()
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="cp-code">Código do cupom</Label>
              <Input
                id="cp-code"
                placeholder="EX: DESCONTO10"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="uppercase"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tipo de desconto</Label>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant={discountType === 'Percentage' ? 'default' : 'outline'}
                    size="sm"
                    className="flex-1 gap-1"
                    onClick={() => setDiscountType('Percentage')}
                  >
                    <Percent className="h-3.5 w-3.5" /> Porcentagem
                  </Button>
                  <Button
                    type="button"
                    variant={discountType === 'Fixed' ? 'default' : 'outline'}
                    size="sm"
                    className="flex-1 gap-1"
                    onClick={() => setDiscountType('Fixed')}
                  >
                    <DollarSign className="h-3.5 w-3.5" /> Fixo (R$)
                  </Button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-value">
                  Valor {discountType === 'Percentage' ? '(%)' : '(R$)'}
                </Label>
                <Input
                  id="cp-value"
                  type="number"
                  min={0}
                  max={discountType === 'Percentage' ? 100 : undefined}
                  step="0.01"
                  placeholder={discountType === 'Percentage' ? '10' : '25.00'}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cp-max">
                  Limite de usos <span className="text-muted-foreground">(opcional)</span>
                </Label>
                <Input
                  id="cp-max"
                  type="number"
                  min={1}
                  placeholder="Ilimitado"
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-expires">
                  Expira em <span className="text-muted-foreground">(opcional)</span>
                </Label>
                <Input
                  id="cp-expires"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => { setShowCreate(false); resetForm() }}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createMut.isPending} className="gap-2">
                {createMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Criar cupom
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/* ── Main page ──────────────────────────────────────────────────── */

export function CouponsPage() {
  const [selectedEvent, setSelectedEvent] = useState<AdminTicketEvent | null>(null)

  if (selectedEvent) {
    return <CouponManager event={selectedEvent} onBack={() => setSelectedEvent(null)} />
  }

  return <EventSelector onSelect={setSelectedEvent} />
}
