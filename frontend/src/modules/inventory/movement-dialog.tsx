import { useMutation, useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { SAVE_FAILED_MESSAGE } from '@/components/system/messages'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { validationErrors } from '@/lib/validation-errors'
import { clinicClock } from '@/modules/agenda/agenda-api'
import { useNow } from '@/modules/agenda/use-now'
import { formatShortDate } from '@/modules/clients/clients-api'
import { type InventoryItem, type InventoryLot, inventoryQuery, type Movement, registerMovement } from './inventory-api'

type Direction = Movement['direction']

const REASONS: Record<Direction, [string, ...string[]]> = {
  in: ['purchase', 'recount'],
  out: ['cabin_use', 'waste', 'expired'],
}
const REASON_LABELS: Record<string, string> = {
  purchase: 'Compra',
  recount: 'Ajuste de conteo',
  cabin_use: 'Uso en cabina',
  waste: 'Merma',
  expired: 'Caducado',
}

function describeLot({ lot, expires_on, quantity }: InventoryLot): string {
  const expiry = expires_on === null ? '' : `, caduca ${formatShortDate(expires_on)}`
  return `${lot ?? 'Sin lote'}${expiry} (${quantity})`
}

/** «Registrar movimiento»: what comes in, with its lot, or what goes out of one of the lots there are. */
export function MovementDialog({ item, onClose }: { item: InventoryItem; onClose: () => void }) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const { date: today } = clinicClock(useNow())
  // As this person saw it. It only moves on once they are told it changed: after losing an answer, trying again with
  // the new revision would count the movement twice.
  const [seen, setSeen] = useState(item)
  const [direction, setDirection] = useState<Direction>('in')
  const [quantity, setQuantity] = useState('1')
  const [reason, setReason] = useState(REASONS.in[0])
  const [lot, setLot] = useState('')
  const [expiresOn, setExpiresOn] = useState('')
  const [lotId, setLotId] = useState(item.lots[0]?.id ?? '')

  const register = useMutation({
    networkMode: 'always',
    mutationFn: (movement: Movement) => registerMovement(item.id, movement),
    onSuccess: (left, movement) => {
      queryClient.setQueryData(inventoryQuery.queryKey, (items) =>
        items?.map((each) => (each.id === left.id ? left : each)),
      )
      onClose()
      notify(`${movement.direction === 'in' ? 'Entrada' : 'Salida'} registrada: ${movement.quantity} ${left.unit}`)
    },
    onError: async (error) => {
      if (validationErrors(error)['revision'] === undefined) return
      const items = await queryClient.fetchQuery({ ...inventoryQuery, staleTime: 0 }).catch(() => undefined)
      const current = items?.find(({ id }) => id === item.id)
      if (current !== undefined) setSeen(current)
    },
    // Also when it fails: it may have been registered and only the answer lost.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: inventoryQuery.queryKey }),
  })
  const errors = validationErrors(register.error)
  const formError =
    errors['revision'] ??
    (register.error !== null && Object.keys(errors).length === 0 ? SAVE_FAILED_MESSAGE : undefined)
  const chosenLot = seen.lots.some(({ id }) => id === lotId) ? lotId : ''

  function isExpired(each: InventoryLot | undefined): boolean {
    return each !== undefined && each.expires_on !== null && each.expires_on < today
  }

  /** What has expired is thrown away, not used. */
  function reasonToTakeOut(id: string): string {
    return isExpired(seen.lots.find((each) => each.id === id)) ? 'expired' : REASONS.out[0]
  }

  function changeDirection(next: Direction) {
    register.reset()
    setDirection(next)
    setReason(next === 'in' ? REASONS.in[0] : reasonToTakeOut(chosenLot))
  }

  function chooseLot(id: string) {
    setLotId(id)
    setReason(reasonToTakeOut(id))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const common = { quantity: quantity.trim() === '' ? null : Number(quantity), reason, revision: seen.revision }
    register.mutate(
      direction === 'in'
        ? { direction, ...common, lot: lot.trim(), expires_on: expiresOn === '' ? null : expiresOn }
        : { direction, ...common, lot_id: chosenLot === '' ? null : chosenLot },
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !register.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar movimiento</DialogTitle>
          <DialogDescription>
            {seen.name}. Hay {seen.stock} {seen.unit}.
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
          {formError !== undefined && (
            <Alert variant="destructive">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          <fieldset disabled={register.isPending} className="grid gap-4">
            <Tabs value={direction} onValueChange={(value) => changeDirection(value as Direction)}>
              <TabsList className="w-full">
                <TabsTrigger value="in">Entrada</TabsTrigger>
                <TabsTrigger value="out" disabled={seen.lots.length === 0}>
                  Salida
                </TabsTrigger>
              </TabsList>
            </Tabs>
            {direction === 'out' && (
              <Field data-invalid={errors['lot_id'] !== undefined}>
                <FieldLabel htmlFor="movement-lot-id">Lote</FieldLabel>
                <Select value={chosenLot} onValueChange={chooseLot}>
                  <SelectTrigger id="movement-lot-id" aria-invalid={errors['lot_id'] !== undefined}>
                    <SelectValue placeholder="Elige un lote" />
                  </SelectTrigger>
                  <SelectContent>
                    {seen.lots.map((each) => (
                      <SelectItem key={each.id} value={each.id}>
                        {describeLot(each)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {isExpired(seen.lots.find(({ id }) => id === chosenLot)) && (
                  <p className="text-sm text-destructive">Este lote ya caducó. No lo uses con pacientes.</p>
                )}
                <FieldError>{errors['lot_id']}</FieldError>
              </Field>
            )}
            <div className="grid grid-cols-2 items-start gap-4">
              <Field data-invalid={errors['quantity'] !== undefined}>
                <FieldLabel htmlFor="movement-quantity">Cantidad</FieldLabel>
                <Input
                  id="movement-quantity"
                  type="number"
                  min={1}
                  aria-invalid={errors['quantity'] !== undefined}
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                />
                <FieldError>{errors['quantity']}</FieldError>
              </Field>
              <Field data-invalid={errors['reason'] !== undefined}>
                <FieldLabel htmlFor="movement-reason">Motivo</FieldLabel>
                <Select value={reason} onValueChange={setReason}>
                  <SelectTrigger id="movement-reason" aria-invalid={errors['reason'] !== undefined}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REASONS[direction].map((each) => (
                      <SelectItem key={each} value={each}>
                        {REASON_LABELS[each]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError>{errors['reason']}</FieldError>
              </Field>
            </div>
            {direction === 'in' && (
              <div className="grid grid-cols-2 items-start gap-4">
                <Field data-invalid={errors['lot'] !== undefined}>
                  <FieldLabel htmlFor="movement-lot">Lote (opcional)</FieldLabel>
                  <Input
                    id="movement-lot"
                    aria-invalid={errors['lot'] !== undefined}
                    value={lot}
                    onChange={(event) => setLot(event.target.value)}
                  />
                  <FieldError>{errors['lot']}</FieldError>
                </Field>
                <Field data-invalid={errors['expires_on'] !== undefined}>
                  <FieldLabel htmlFor="movement-expiry">Caducidad (opcional)</FieldLabel>
                  <Input
                    id="movement-expiry"
                    type="date"
                    aria-invalid={errors['expires_on'] !== undefined}
                    value={expiresOn}
                    onChange={(event) => setExpiresOn(event.target.value)}
                  />
                  {expiresOn !== '' && expiresOn < today && errors['expires_on'] === undefined && (
                    <p className="text-sm text-warning">Esa fecha ya pasó.</p>
                  )}
                  <FieldError>{errors['expires_on']}</FieldError>
                </Field>
              </div>
            )}
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={register.isPending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={register.isPending}>
              {direction === 'in' ? 'Registrar entrada' : 'Registrar salida'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
