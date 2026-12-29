import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, Minus, Plus, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { SAVE_FAILED_MESSAGE, SYSTEM_UNAVAILABLE_MESSAGE } from '@/components/system/messages'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ApiError } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { validationErrors } from '@/lib/validation-errors'
import type { Client } from '@/modules/clients/clients-api'
import { PatientField } from '@/modules/clients/patient-field'
import { inventoryQuery } from '@/modules/inventory/inventory-api'
import { formatPrice } from '@/modules/services/services-api'
import {
  chargeSale,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
  registerQuery,
  type SaleOption,
  saleOptionsQuery,
  saleTotals,
} from './sales-api'

const DISCOUNTS = [0, 5, 10, 15]
const MOST_UNITS = 999
const UNKNOWN_OUTCOME_MESSAGE =
  'No sabemos si la venta se cobró. Vuelve a intentarlo: si ya se había cobrado, no se cobra dos veces.'

const list = new Intl.ListFormat('es')

type Line = { option: SaleOption; quantity: number }

/** «Nueva venta». Starts over, empty, after each sale. */
export function NewSaleCard() {
  const [salesMade, setSalesMade] = useState(0)
  return (
    <Card className="gap-5">
      <CardHeader>
        <CardTitle>Nueva venta</CardTitle>
      </CardHeader>
      <NewSaleForm key={salesMade} onFinished={() => setSalesMade((made) => made + 1)} />
    </Card>
  )
}

function NewSaleForm({ onFinished }: { onFinished: () => void }) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const { data: options, error: optionsError, isFetching, refetch } = useQuery(saleOptionsQuery)
  const [key, setKey] = useState(() => crypto.randomUUID())
  const [patient, setPatient] = useState<Client | null>(null)
  const [added, setAdded] = useState<Line[]>([])
  const [discountPercent, setDiscountPercent] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card')

  // With the price and stock of now, not of when it was added.
  const lines = added.map(({ option, quantity }) => {
    const current = options?.find(({ id }) => id === option.id)
    return { option: current ?? option, quantity, most: current ? (current.available ?? MOST_UNITS) : quantity }
  })
  const totals = saleTotals(
    lines.map(({ option, quantity }) => ({ price: option.price, quantity })),
    discountPercent,
  )

  const charge = useMutation({
    networkMode: 'always',
    mutationFn: chargeSale,
    onSuccess: (sale) => {
      onFinished()
      if (sale.cancellation === null) {
        notify(`Venta cobrada: ${formatPrice(sale.total)}`)
      } else {
        notify(`La venta ${sale.folio} se cobró, pero ya está cancelada.`, 'error')
      }
    },
    onError: (error) => {
      const { key: usedKey, register } = validationErrors(error)
      // An earlier attempt was charged and this is a different sale, so it needs its own key.
      if (usedKey !== undefined) setKey(crypto.randomUUID())
      // The form goes away with the register, and the message with it.
      if (register !== undefined) notify(register, 'error')
    },
    // Also when it fails: it may have been charged and only the answer lost.
    onSettled: () => {
      for (const queryKey of [['sales'], registerQuery.queryKey, saleOptionsQuery.queryKey, inventoryQuery.queryKey]) {
        void queryClient.invalidateQueries({ queryKey })
      }
    },
  })
  const errors = validationErrors(charge.error)
  const missing = lines.filter((_, index) => errors[`lines/${index}`] !== undefined)
  const isUnknown = charge.error !== null && !(charge.error instanceof ApiError && charge.error.status < 500)
  const formError =
    charge.error === null || missing.length > 0 || errors['client_id'] !== undefined || errors['register'] !== undefined
      ? undefined
      : isUnknown
        ? UNKNOWN_OUTCOME_MESSAGE
        : (errors['total'] ?? errors['key'] ?? errors['lines'] ?? SAVE_FAILED_MESSAGE)

  function changeLines(next: Line[]) {
    charge.reset()
    setAdded(next)
  }

  function changeQuantity(id: string, change: number) {
    changeLines(
      lines.map(({ option, quantity, most }) => ({
        option,
        quantity: option.id === id ? Math.max(1, change > 0 ? Math.min(most, quantity + change) : quantity + change) : quantity,
      })),
    )
  }

  function add(id: string) {
    const option = options?.find((candidate) => candidate.id === id)
    if (option === undefined) return
    if (added.some((line) => line.option.id === id)) changeQuantity(id, 1)
    else changeLines([...added, { option, quantity: 1 }])
  }

  function handleCharge() {
    charge.mutate({
      key,
      client_id: patient?.id ?? null,
      payment_method: paymentMethod,
      discount_percent: discountPercent,
      total: totals.total,
      lines: lines.map(({ option, quantity }) =>
        option.service_id === null
          ? { item_id: option.item_id ?? '', quantity }
          : { service_id: option.service_id, quantity },
      ),
    })
  }

  return (
    <>
      <CardContent>
        <fieldset disabled={charge.isPending} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
          <PatientField
            id="sale-patient"
            patient={patient}
            onChange={(next) => {
              charge.reset()
              setPatient(next)
            }}
            error={errors['client_id']}
          />
          <Field>
            <FieldLabel htmlFor="sale-add">Agregar servicio o producto</FieldLabel>
            <Select value="" onValueChange={add} disabled={charge.isPending || options === undefined}>
              <SelectTrigger id="sale-add" className="w-full">
                <SelectValue placeholder="Elige del catálogo" />
              </SelectTrigger>
              <SelectContent>
                {options?.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {`${option.name}, ${formatPrice(option.price)}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {optionsError !== null && options === undefined && (
              <div className="flex items-center justify-between gap-3">
                <FieldError>{SYSTEM_UNAVAILABLE_MESSAGE}</FieldError>
                <Button type="button" size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>
                  Reintentar
                </Button>
              </div>
            )}
          </Field>
          <div className="divide-y border-y text-sm">
            {lines.length === 0 && (
              <p className="py-6 text-center text-muted-foreground">Agrega un servicio o producto para cobrar.</p>
            )}
            {lines.map(({ option, quantity, most }, index) => (
              <SaleLine
                key={option.id}
                name={option.name}
                price={option.price}
                quantity={quantity}
                canAdd={quantity < most}
                error={errors[`lines/${index}`]}
                onChange={(change) => changeQuantity(option.id, change)}
                onRemove={() => changeLines(added.filter((line) => line.option.id !== option.id))}
              />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="sale-discount">Descuento</FieldLabel>
              <Select
                value={String(discountPercent)}
                onValueChange={(value) => {
                  charge.reset()
                  setDiscountPercent(Number(value))
                }}
                disabled={charge.isPending}
              >
                <SelectTrigger id="sale-discount" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DISCOUNTS.map((percent) => (
                    <SelectItem key={percent} value={String(percent)}>
                      {percent === 0 ? 'Sin descuento' : `${percent} %`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="sale-payment">Forma de pago</FieldLabel>
              <Select
                value={paymentMethod}
                onValueChange={(value) => {
                  charge.reset()
                  setPaymentMethod(value as PaymentMethod)
                }}
                disabled={charge.isPending}
              >
                <SelectTrigger id="sale-payment" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(['card', 'cash', 'transfer'] as const).map((method) => (
                    <SelectItem key={method} value={method}>
                      {PAYMENT_METHOD_LABELS[method]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="grid gap-1.5 text-sm tabular-nums">
            {totals.discount > 0 && (
              <>
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatPrice(totals.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Descuento</span>
                  <span>{`-${formatPrice(totals.discount)}`}</span>
                </div>
              </>
            )}
            <div className="flex items-baseline justify-between">
              <span className="font-semibold">Total</span>
              <span className="text-[26px] leading-8 font-medium">{formatPrice(totals.total)}</span>
            </div>
          </div>
          {missing.length > 0 && (
            <Alert variant="destructive">
              <TriangleAlert aria-hidden="true" />
              <AlertTitle>Ya no alcanza la existencia</AlertTitle>
              <AlertDescription>
                {`No se cobró nada. Corrige: ${list.format(missing.map(({ option }) => option.name))}.`}
              </AlertDescription>
            </Alert>
          )}
          {formError !== undefined && (
            <Alert variant="destructive">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
        </fieldset>
      </CardContent>
      <CardFooter>
        <Button
          size="lg"
          className="w-full"
          disabled={lines.length === 0 || charge.isPending}
          aria-busy={charge.isPending}
          onClick={handleCharge}
        >
          {charge.isPending ? (
            <>
              <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
              Registrando la venta
            </>
          ) : (
            `Cobrar ${formatPrice(totals.total)}`
          )}
        </Button>
      </CardFooter>
    </>
  )
}

type SaleLineProps = {
  name: string
  price: number
  quantity: number
  canAdd: boolean
  error: string | undefined
  onChange: (change: number) => void
  onRemove: () => void
}

function SaleLine({ name, price, quantity, canAdd, error, onChange, onRemove }: SaleLineProps) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{name}</div>
        <div
          className={cn(
            'text-xs tabular-nums',
            error === undefined ? 'text-muted-foreground' : 'font-medium text-destructive',
          )}
        >
          {error ?? formatPrice(price)}
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="icon-xs"
          variant="outline"
          aria-label={`Quitar una unidad de ${name}`}
          disabled={quantity === 1}
          onClick={() => onChange(-1)}
        >
          <Minus />
        </Button>
        <span className={cn('w-6 text-center tabular-nums', error !== undefined && 'font-semibold text-destructive')}>
          {quantity}
        </span>
        <Button
          type="button"
          size="icon-xs"
          variant="outline"
          aria-label={`Agregar una unidad de ${name}`}
          disabled={!canAdd}
          onClick={() => onChange(1)}
        >
          <Plus />
        </Button>
      </div>
      <span className="min-w-16 text-right tabular-nums">
        {formatPrice(saleTotals([{ price, quantity }], 0).total)}
      </span>
      <Button type="button" size="icon-xs" variant="ghost" aria-label={`Eliminar ${name}`} onClick={onRemove}>
        <X />
      </Button>
    </div>
  )
}
