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
import { validationErrors } from '@/lib/validation-errors'
import { formatPrice } from '@/modules/services/services-api'
import { openRegister, registerQuery } from './sales-api'

/** «Abrir caja»: the cash there is to start with. */
export function OpenRegisterDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [cash, setCash] = useState('')
  const open = useMutation({
    networkMode: 'always',
    mutationFn: openRegister,
    onSuccess: (register) => {
      queryClient.setQueryData(registerQuery.queryKey, register)
      onClose()
      notify(`Caja abierta con ${formatPrice(register.opening_cash)}`)
    },
    onError: (error) => {
      const alreadyOpen = validationErrors(error)['register']
      if (alreadyOpen === undefined) return
      onClose()
      notify(alreadyOpen, 'error')
    },
    // Also when it fails: it may have been opened and only the answer lost.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: registerQuery.queryKey }),
  })
  const error = validationErrors(open.error)['opening_cash']

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    open.mutate(cash.trim() === '' ? null : Number(cash))
  }

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && !open.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Abrir caja</DialogTitle>
          <DialogDescription>
            Cuenta el efectivo con el que empiezas. El corte lo usa para saber cuánto debe haber al cerrar.
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
          {open.error !== null && error === undefined && (
            <Alert variant="destructive">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>{SAVE_FAILED_MESSAGE}</AlertDescription>
            </Alert>
          )}
          <fieldset disabled={open.isPending}>
            <Field data-invalid={error !== undefined}>
              <FieldLabel htmlFor="opening-cash">Fondo inicial (pesos)</FieldLabel>
              <Input
                id="opening-cash"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                aria-invalid={error !== undefined}
                value={cash}
                onChange={(event) => setCash(event.target.value)}
              />
              <FieldError>{error}</FieldError>
            </Field>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={open.isPending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={open.isPending}>
              Abrir caja
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
