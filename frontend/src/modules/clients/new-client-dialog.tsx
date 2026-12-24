import { TriangleAlert } from 'lucide-react'
import { type FormEvent, type ReactNode, useState } from 'react'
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
import { cn } from '@/lib/utils'
import {
  MARITAL_STATUSES,
  maritalStatusLabel,
  maskPhone,
  type NewClient,
  PHONE_DIGITS,
  phoneDigits,
  SEX_LABELS,
  SEXES,
} from './clients-api'

export type NewClientErrors = Partial<Record<keyof NewClient, string>>

type NewClientDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (client: NewClient) => void
  errors: NewClientErrors
  formError?: string | undefined
  isSubmitting: boolean
  /** Allergies are clinical: only people who can see the clinical records are asked about them. */
  asksAllergies: boolean
}

const EMPTY: NewClient = {
  name: '',
  sex: '',
  phone: '',
  email: '',
  birth_date: '',
  marital_status: '',
  occupation: '',
  language: '',
  religion: '',
  address: '',
  has_allergies: null,
  allergies: '',
}

type TextKey = 'name' | 'email' | 'birth_date' | 'occupation' | 'language' | 'religion' | 'address'

export function NewClientDialog({ open, onOpenChange, ...formProps }: NewClientDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nuevo cliente</DialogTitle>
          <DialogDescription>
            Nombre, sexo y teléfono son obligatorios. Lo demás se puede completar en su visita.
          </DialogDescription>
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

/** Today on this computer's calendar, as YYYY-MM-DD. */
function today(): string {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}

function yearsSince(date: string, on: string): number {
  const [year, month, day] = date.split('-').map(Number)
  const [onYear, onMonth, onDay] = on.split('-').map(Number)
  if (year === undefined || month === undefined || day === undefined) return 0
  if (onYear === undefined || onMonth === undefined || onDay === undefined) return 0
  return onYear - year - (onMonth < month || (onMonth === month && onDay < day) ? 1 : 0)
}

/** The «Datos personales» of the clinical history as fields, to register a client or correct one. */
export function ClientForm({
  onCancel,
  onSubmit,
  errors,
  formError,
  isSubmitting,
  submitLabel,
  asksAllergies,
  initial = EMPTY,
}: ClientFormProps) {
  const [values, setValues] = useState<NewClient>(initial)
  const set = (changes: Partial<NewClient>) => setValues({ ...values, ...changes })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const { has_allergies: hasAllergies, allergies, ...personal } = values
    onSubmit(
      asksAllergies ? { ...personal, has_allergies: hasAllergies ?? null, allergies: allergies ?? '' } : personal,
    )
  }

  const birthDateLabel =
    values.birth_date !== '' && values.birth_date <= today()
      ? `Fecha de nacimiento (${yearsSince(values.birth_date, today())} años)`
      : 'Fecha de nacimiento'

  return (
    <form noValidate onSubmit={handleSubmit}>
      {/* While saving, nothing can change: an edit typed now would not be in what is being saved. */}
      <fieldset disabled={isSubmitting} className="grid min-w-0 items-start gap-4 sm:grid-cols-2">
        {formError !== undefined && (
          <Alert variant="destructive" className="sm:col-span-2">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}
        {textField('name', 'Nombre completo', { wide: true })}
        <Field data-invalid={errors.sex !== undefined} className="sm:col-span-2">
          <FieldLabel id="client-sex">Sexo</FieldLabel>
          <Choices
            labelledBy="client-sex"
            name="sex"
            className="grid grid-cols-2 gap-4"
            invalid={errors.sex !== undefined}
            options={SEXES.map((sex) => [sex, SEX_LABELS[sex]])}
            value={values.sex}
            onChange={(sex) => set({ sex })}
          />
          {errors.sex !== undefined && <FieldError>{errors.sex}</FieldError>}
        </Field>
        <Field data-invalid={errors.phone !== undefined}>
          <FieldLabel htmlFor="client-phone">Teléfono</FieldLabel>
          <Input
            id="client-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="55 1234 5678"
            maxLength={maskPhone('0'.repeat(PHONE_DIGITS)).length}
            value={maskPhone(values.phone)}
            aria-invalid={errors.phone !== undefined}
            onChange={(event) => set({ phone: phoneDigits(event.target.value) })}
          />
          {errors.phone !== undefined && <FieldError>{errors.phone}</FieldError>}
        </Field>
        {textField('email', 'Correo', { type: 'email' })}
        {textField('birth_date', birthDateLabel, { type: 'date', max: today() })}
        <Field data-invalid={errors.marital_status !== undefined}>
          <FieldLabel htmlFor="client-marital_status">Estado civil</FieldLabel>
          <Select
            value={values.marital_status}
            onValueChange={(value) =>
              set({ marital_status: MARITAL_STATUSES.find((status) => status === value) ?? '' })
            }
          >
            <SelectTrigger
              id="client-marital_status"
              className="w-full"
              aria-invalid={errors.marital_status !== undefined}
            >
              <SelectValue placeholder="Elige una opción" />
            </SelectTrigger>
            <SelectContent>
              {MARITAL_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {maritalStatusLabel(status, values.sex)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.marital_status !== undefined && <FieldError>{errors.marital_status}</FieldError>}
        </Field>
        {textField('occupation', 'Profesión')}
        {textField('language', 'Lengua')}
        {textField('religion', 'Religión')}
        {textField('address', 'Domicilio')}
        {asksAllergies && (
          <div className="grid gap-3 border-t py-3 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <span
                id="client-allergies-question"
                className={cn('text-sm', errors.allergies !== undefined && 'font-medium text-destructive')}
              >
                ¿Tiene alguna alergia?
              </span>
              <Choices
                labelledBy="client-allergies-question"
                name="has_allergies"
                className="flex gap-2"
                invalid={errors.allergies !== undefined}
                options={[
                  ['no', 'No'],
                  ['yes', 'Sí'],
                ]}
                value={values.has_allergies === true ? 'yes' : values.has_allergies === false ? 'no' : ''}
                onChange={(answer) => set({ has_allergies: answer === 'yes' })}
              />
            </div>
            {values.has_allergies === true && (
              <Field data-invalid={errors.allergies !== undefined}>
                <FieldLabel htmlFor="client-allergies">A qué</FieldLabel>
                <Input
                  id="client-allergies"
                  value={values.allergies ?? ''}
                  aria-invalid={errors.allergies !== undefined}
                  onChange={(event) => set({ allergies: event.target.value })}
                />
              </Field>
            )}
            {errors.allergies !== undefined && <FieldError>{errors.allergies}</FieldError>}
          </div>
        )}
        <DialogFooter className="sm:col-span-2">
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {submitLabel}
          </Button>
        </DialogFooter>
      </fieldset>
    </form>
  )

  function textField(key: TextKey, label: string, options: { type?: string; wide?: boolean; max?: string } = {}) {
    const id = `client-${key}`
    const error = errors[key]
    return (
      <Field data-invalid={error !== undefined} className={options.wide === true ? 'sm:col-span-2' : undefined}>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input
          id={id}
          type={options.type ?? 'text'}
          {...(options.max === undefined ? {} : { max: options.max })}
          value={values[key]}
          aria-invalid={error !== undefined}
          onChange={(event) => set({ [key]: event.target.value })}
        />
        {error !== undefined && <FieldError>{error}</FieldError>}
      </Field>
    )
  }
}

type ChoicesProps<T extends string> = {
  labelledBy: string
  name: string
  className: string
  invalid: boolean
  options: [T, ReactNode][]
  value: T | ''
  onChange: (value: T) => void
}

/** A one-of choice drawn as bordered boxes, the selected one highlighted, as in the design. */
function Choices<T extends string>({
  labelledBy,
  name,
  className,
  invalid,
  options,
  value,
  onChange,
}: ChoicesProps<T>) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} aria-invalid={invalid} className={className}>
      {options.map(([option, label]) => (
        <label
          key={option}
          className={cn(
            'flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm',
            value === option && 'border-primary bg-secondary font-medium text-secondary-foreground',
            invalid && 'border-destructive',
          )}
        >
          <input
            type="radio"
            name={name}
            value={option}
            className="size-4 accent-primary"
            checked={value === option}
            onChange={() => onChange(option)}
          />
          {label}
        </label>
      ))}
    </div>
  )
}
