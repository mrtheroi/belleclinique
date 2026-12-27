import { TriangleAlert } from 'lucide-react'
import { type FormEvent, useState } from 'react'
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
import { AREAS, type Area, areaName } from '@/modules/specialists/areas'
import type { Service, ServiceFields } from './services-api'

export type ServiceErrors = Partial<Record<keyof ServiceFields, string>>

type ServiceDialogProps = {
  /** `'new'` for a new service, or the service being corrected; `null` keeps the dialog closed. */
  service: Service | 'new' | null
  /** The area a new service starts with: the tab the list is on. */
  defaultArea?: Area | undefined
  /** The areas some specialist attends; unknown when this person cannot see the specialists. */
  attendedAreas?: readonly Area[] | undefined
  onClose: () => void
  onSubmit: (fields: ServiceFields) => void
  errors: ServiceErrors
  formError?: string | undefined
  isSubmitting: boolean
}

export function ServiceDialog({ service, onClose, isSubmitting, ...rest }: ServiceDialogProps) {
  return (
    <Dialog open={service !== null} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="sm:max-w-md">
        {service !== null && <ServiceForm service={service} onClose={onClose} isSubmitting={isSubmitting} {...rest} />}
      </DialogContent>
    </Dialog>
  )
}

/** What the person typed, as text, until it is sent. */
type Draft = { name: string; area: Area | ''; minutes: string; price: string }

function ServiceForm({
  service,
  defaultArea,
  attendedAreas,
  onClose,
  onSubmit,
  errors,
  formError,
  isSubmitting,
}: ServiceDialogProps & { service: Service | 'new' }) {
  const isNew = service === 'new'
  const [draft, setDraft] = useState<Draft>(
    isNew
      ? { name: '', area: defaultArea ?? '', minutes: '60', price: '' }
      : {
          name: service.name,
          area: service.area,
          minutes: String(service.duration_minutes),
          price: String(service.price),
        },
  )

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit({
      name: draft.name.trim(),
      area: draft.area === '' ? null : draft.area,
      duration_minutes: draft.minutes.trim() === '' ? null : Number(draft.minutes),
      price: draft.price.trim() === '' ? null : Number(draft.price),
    })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{isNew ? 'Nuevo servicio' : 'Editar servicio'}</DialogTitle>
        <DialogDescription>
          {isNew ? 'Aparecerá en la Agenda y en Ventas.' : 'Las citas ya agendadas conservan su duración y su precio.'}
        </DialogDescription>
      </DialogHeader>
      <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
        {formError !== undefined && (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}
        <fieldset disabled={isSubmitting} className="grid gap-4">
          <Field data-invalid={errors.name !== undefined}>
            <FieldLabel htmlFor="service-name">Nombre</FieldLabel>
            <Input
              id="service-name"
              aria-invalid={errors.name !== undefined}
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            />
            <FieldError>{errors.name}</FieldError>
          </Field>
          <Field data-invalid={errors.area !== undefined}>
            <FieldLabel htmlFor="service-area">Área</FieldLabel>
            <Select value={draft.area} onValueChange={(area) => setDraft({ ...draft, area: area as Area })}>
              <SelectTrigger id="service-area" aria-invalid={errors.area !== undefined}>
                <SelectValue placeholder="Elige un área" />
              </SelectTrigger>
              <SelectContent>
                {AREAS.map((area) => (
                  <SelectItem key={area} value={area}>
                    {areaName(area)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {draft.area !== '' && attendedAreas !== undefined && !attendedAreas.includes(draft.area) && (
              <p className="text-sm text-warning">Ninguna especialista atiende esta área todavía.</p>
            )}
            <FieldError>{errors.area}</FieldError>
          </Field>
          <div className="grid grid-cols-2 items-start gap-4">
            <Field data-invalid={errors.duration_minutes !== undefined}>
              <FieldLabel htmlFor="service-minutes">Duración (minutos)</FieldLabel>
              <Input
                id="service-minutes"
                type="number"
                min={15}
                max={240}
                step={5}
                aria-invalid={errors.duration_minutes !== undefined}
                value={draft.minutes}
                onChange={(event) => setDraft({ ...draft, minutes: event.target.value })}
              />
              <FieldError>{errors.duration_minutes}</FieldError>
            </Field>
            <Field data-invalid={errors.price !== undefined}>
              <FieldLabel htmlFor="service-price">Precio (pesos)</FieldLabel>
              <Input
                id="service-price"
                type="number"
                min={0}
                step="any"
                aria-invalid={errors.price !== undefined}
                value={draft.price}
                onChange={(event) => setDraft({ ...draft, price: event.target.value })}
              />
              <FieldError>{errors.price}</FieldError>
            </Field>
          </div>
        </fieldset>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isNew ? 'Guardar servicio' : 'Guardar cambios'}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}
