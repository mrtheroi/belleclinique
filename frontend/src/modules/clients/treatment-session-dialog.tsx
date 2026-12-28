import { useMutation, useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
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
import { Textarea } from '@/components/ui/textarea'
import { validationErrors } from '@/lib/validation-errors'
import { formatShortDate } from './clients-api'
import {
  saveTreatmentSession,
  type TreatmentRecord,
  type TreatmentSession,
  treatmentSessionsQuery,
} from './treatment-sessions-api'

type TreatmentSessionDialogProps = {
  clientId: string
  session: TreatmentSession
  onClose: () => void
}

/** Captures what was applied in a session, or corrects it. */
export function TreatmentSessionDialog({ clientId, session, onClose }: TreatmentSessionDialogProps) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const { queryKey } = treatmentSessionsQuery(clientId)
  const [record, setRecord] = useState<TreatmentRecord>({
    lot: session.lot ?? '',
    dose: session.dose ?? '',
    note: session.note ?? '',
  })
  const save = useMutation({
    mutationFn: () => saveTreatmentSession(clientId, session, record),
    onSuccess: (saved) => {
      // Shown from the answer, in case the list cannot be asked again.
      queryClient.setQueryData(queryKey, (sessions) => sessions?.map((item) => (item.id === saved.id ? saved : item)))
      notify(session.recorded ? 'Sesión actualizada' : 'Sesión registrada')
      onClose()
    },
    // Also when refused: someone else may have saved it meanwhile.
    onSettled: () => void queryClient.invalidateQueries({ queryKey }),
  })
  const errors: Partial<Record<keyof TreatmentRecord | 'revision', string>> = validationErrors(save.error)
  const failure =
    errors.revision ??
    (save.error !== null && Object.keys(errors).length === 0
      ? 'No pudimos guardar la sesión. Inténtalo de nuevo.'
      : undefined)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save.mutate()
  }

  return (
    // While it is being saved the dialog stays: closing it would hide whether it was.
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{session.recorded ? 'Editar sesión' : 'Registrar sesión'}</DialogTitle>
          <DialogDescription>{`${session.service_name}, ${formatShortDate(session.date)}`}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
          {failure !== undefined && (
            <Alert variant="destructive">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>{failure}</AlertDescription>
            </Alert>
          )}
          <fieldset disabled={save.isPending} className="grid gap-4">
            <div className="grid grid-cols-2 items-start gap-4">
              <Field data-invalid={errors.lot !== undefined}>
                <FieldLabel htmlFor="session-lot">Lote</FieldLabel>
                <Input
                  id="session-lot"
                  aria-invalid={errors.lot !== undefined}
                  value={record.lot}
                  onChange={(event) => setRecord({ ...record, lot: event.target.value })}
                />
                <FieldError>{errors.lot}</FieldError>
              </Field>
              <Field data-invalid={errors.dose !== undefined}>
                <FieldLabel htmlFor="session-dose">Dosis</FieldLabel>
                <Input
                  id="session-dose"
                  placeholder="24 U"
                  aria-invalid={errors.dose !== undefined}
                  value={record.dose}
                  onChange={(event) => setRecord({ ...record, dose: event.target.value })}
                />
                <FieldError>{errors.dose}</FieldError>
              </Field>
            </div>
            <Field data-invalid={errors.note !== undefined}>
              <FieldLabel htmlFor="session-note">Nota</FieldLabel>
              <Textarea
                id="session-note"
                placeholder="Zona tratada y cómo reaccionó"
                aria-invalid={errors.note !== undefined}
                value={record.note}
                onChange={(event) => setRecord({ ...record, note: event.target.value })}
              />
              <FieldError>{errors.note}</FieldError>
            </Field>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {session.recorded ? 'Guardar cambios' : 'Guardar sesión'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
