import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Package, TriangleAlert } from 'lucide-react'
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
import { Textarea } from '@/components/ui/textarea'
import { validationErrors } from '@/lib/validation-errors'
import { inventoryQuery } from '@/modules/inventory/inventory-api'
import { formatPrice } from '@/modules/services/services-api'
import { cancelSale, registerQuery, type Sale, saleOptionsQuery } from './sales-api'

const list = new Intl.ListFormat('es')

/** «Cancelar venta»: asks why. The sale stays in the list and its products go back to the inventory. */
export function CancelSaleDialog({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [reason, setReason] = useState('')
  const cancel = useMutation({
    networkMode: 'always',
    mutationFn: () => cancelSale(sale.id, reason.trim()),
    onSuccess: () => {
      onClose()
      notify(`Venta ${sale.folio} cancelada`)
    },
    // Also when it fails: it may have been cancelled, or the register closed, meanwhile.
    onSettled: () => {
      for (const queryKey of [['sales'], registerQuery.queryKey, saleOptionsQuery.queryKey, inventoryQuery.queryKey]) {
        void queryClient.invalidateQueries({ queryKey })
      }
    },
  })
  const errors = validationErrors(cancel.error)
  const formError =
    cancel.error === null || errors['reason'] !== undefined
      ? undefined
      : (errors['sale'] ?? errors['register'] ?? SAVE_FAILED_MESSAGE)
  const products = sale.lines.filter((line) => line.is_product)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    cancel.mutate()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !cancel.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancelar venta</DialogTitle>
          <DialogDescription>
            {sale.folio}, {sale.client_name}, {formatPrice(sale.total)}
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
          {formError !== undefined && (
            <Alert variant="destructive">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          <Field data-invalid={errors['reason'] !== undefined}>
            <FieldLabel htmlFor="cancellation-reason">Motivo</FieldLabel>
            <Textarea
              id="cancellation-reason"
              rows={3}
              disabled={cancel.isPending}
              aria-invalid={errors['reason'] !== undefined}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <FieldError>{errors['reason']}</FieldError>
          </Field>
          {products.length > 0 && (
            <div className="flex gap-2 rounded-md bg-muted px-3 py-2.5 text-sm">
              <Package aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <p>
                {`Los productos vuelven al inventario: ${list.format(products.map(({ name, quantity }) => `${name} (${quantity})`))}.`}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={cancel.isPending}>
              Volver
            </Button>
            <Button type="submit" variant="destructive" disabled={cancel.isPending}>
              Cancelar venta
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
