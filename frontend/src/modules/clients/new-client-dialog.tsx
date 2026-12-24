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
import { maskPhone, type NewClient, PHONE_DIGITS, phoneDigits } from './clients-api'

export type NewClientErrors = Partial<Record<keyof NewClient, string>>

type NewClientDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (client: NewClient) => void
  errors: NewClientErrors
  formError?: string | undefined
  isSubmitting: boolean
}

const EMPTY: NewClient = {
  name: '',
  birth_date: '',
  marital_status: '',
  occupation: '',
  language: '',
  religion: '',
  address: '',
  allergies: '',
  phone: '',
  email: '',
}

type TextField = { key: Exclude<keyof NewClient, 'marital_status'>; label: string; type?: string; wide?: boolean }

/** The «Datos personales» of the clinical history, in the order of the paper form. */
const FIELDS: TextField[] = [
  { key: 'name', label: 'Nombre completo', wide: true },
  { key: 'birth_date', label: 'Fecha de nacimiento', type: 'date' },
  { key: 'occupation', label: 'Profesión' },
  { key: 'language', label: 'Lengua' },
  { key: 'religion', label: 'Religión' },
  { key: 'address', label: 'Domicilio', wide: true },
  { key: 'allergies', label: 'Alergias', wide: true },
  { key: 'phone', label: 'Teléfono', type: 'tel' },
  { key: 'email', label: 'Correo', type: 'email' },
]

export function NewClientDialog({ open, onOpenChange, ...formProps }: NewClientDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nuevo cliente</DialogTitle>
          <DialogDescription>Datos personales de la historia clínica.</DialogDescription>
        </DialogHeader>
        {open && <ClientForm submitLabel="Guardar cliente" onCancel={() => onOpenChange(false)} {...formProps} />}
      </DialogContent>
    </Dialog>
  )
}

type ClientFormProps = Omit<NewClientDialogProps, 'open' | 'onOpenChange'> & {
  onCancel: () => void
  submitLabel: string
  /** The data the fields start with: empty for a new client, the current ones when correcting. */
  initial?: NewClient
}

/** The «Datos personales» of the clinical history as fields, to register a client or correct one. */
export function ClientForm({
  onCancel,
  onSubmit,
  errors,
  formError,
  isSubmitting,
  submitLabel,
  initial = EMPTY,
}: ClientFormProps) {
  const [values, setValues] = useState<NewClient>(initial)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit(values)
  }

  return (
    <form className="grid gap-4 sm:grid-cols-2" noValidate onSubmit={handleSubmit}>
      {formError !== undefined && (
        <Alert variant="destructive" className="sm:col-span-2">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
      {FIELDS.slice(0, 2).map((field) => renderField(field))}
      <Field data-invalid={errors.marital_status !== undefined}>
        <FieldLabel id="client-marital-status">Estado civil</FieldLabel>
        <div role="radiogroup" aria-labelledby="client-marital-status" className="flex h-9 items-center gap-6">
          {(
            [
              ['single', 'Soltero(a)'],
              ['married', 'Casado(a)'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="marital_status"
                value={value}
                className="size-4 accent-primary"
                checked={values.marital_status === value}
                onChange={() => setValues({ ...values, marital_status: value })}
              />
              {label}
            </label>
          ))}
        </div>
        {errors.marital_status !== undefined && <FieldError>{errors.marital_status}</FieldError>}
      </Field>
      {FIELDS.slice(2).map((field) => renderField(field))}
      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  )

  function renderField({ key, label, type, wide }: TextField) {
    const id = `client-${key}`
    const error = errors[key]
    return (
      <Field key={key} data-invalid={error !== undefined} className={wide === true ? 'sm:col-span-2' : undefined}>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {key === 'phone' ? (
          <Input
            id={id}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="55 1234 5678"
            maxLength={maskPhone('0'.repeat(PHONE_DIGITS)).length}
            value={maskPhone(values.phone)}
            aria-invalid={error !== undefined}
            onChange={(event) => setValues({ ...values, phone: phoneDigits(event.target.value) })}
          />
        ) : (
          <Input
            id={id}
            type={type ?? 'text'}
            value={values[key]}
            aria-invalid={error !== undefined}
            onChange={(event) => setValues({ ...values, [key]: event.target.value })}
          />
        )}
        {error !== undefined && <FieldError>{error}</FieldError>}
      </Field>
    )
  }
}
