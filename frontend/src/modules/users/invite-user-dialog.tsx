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
import { SpecialistProfileFields } from '@/modules/specialists/specialist-profile-fields'
import type { SpecialistProfile } from '@/modules/specialists/specialist-dialog'
import { ROLES, type Role, roleSchema } from './users-api'

export type InviteValues = { name: string; email: string; role: Role; specialist?: SpecialistProfile }
export type InviteErrors = Partial<Record<'name' | 'email' | 'role' | 'specialist/areas' | 'specialist/room', string>>

type InviteUserDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: InviteValues) => void
  errors: InviteErrors
  formError?: string | undefined
  isSubmitting: boolean
}

export function InviteUserDialog({
  open,
  onOpenChange,
  onSubmit,
  errors,
  formError,
  isSubmitting,
}: InviteUserDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invitar usuario</DialogTitle>
          <DialogDescription>Recibirá un correo para crear su contraseña.</DialogDescription>
        </DialogHeader>
        {open && (
          <InviteForm
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
            errors={errors}
            formError={formError}
            isSubmitting={isSubmitting}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

type InviteFormProps = Pick<InviteUserDialogProps, 'onSubmit' | 'errors' | 'formError' | 'isSubmitting'> & {
  onCancel: () => void
}

function InviteForm({ onCancel, onSubmit, errors, formError, isSubmitting }: InviteFormProps) {
  const [values, setValues] = useState<Omit<InviteValues, 'specialist'>>({ name: '', email: '', role: 'Asistente' })
  const [profile, setProfile] = useState<SpecialistProfile>({ areas: [], room: '' })
  const invitesSpecialist = values.role === 'Especialista'

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit(
      invitesSpecialist ? { ...values, specialist: { areas: profile.areas, room: profile.room.trim() } } : values,
    )
  }

  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
      {formError !== undefined && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
      <Field data-invalid={errors.name !== undefined}>
        <FieldLabel htmlFor="invite-name">Nombre</FieldLabel>
        <Input
          id="invite-name"
          value={values.name}
          aria-invalid={errors.name !== undefined}
          onChange={(event) => setValues({ ...values, name: event.target.value })}
        />
        {errors.name !== undefined && <FieldError>{errors.name}</FieldError>}
      </Field>
      <Field data-invalid={errors.email !== undefined}>
        <FieldLabel htmlFor="invite-email">Correo</FieldLabel>
        <Input
          id="invite-email"
          type="email"
          value={values.email}
          aria-invalid={errors.email !== undefined}
          onChange={(event) => setValues({ ...values, email: event.target.value })}
        />
        {errors.email !== undefined && <FieldError>{errors.email}</FieldError>}
      </Field>
      <Field data-invalid={errors.role !== undefined}>
        <FieldLabel htmlFor="invite-role">Rol</FieldLabel>
        <Select value={values.role} onValueChange={(value) => setValues({ ...values, role: roleSchema.parse(value) })}>
          <SelectTrigger id="invite-role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ROLES.map((role) => (
              <SelectItem key={role} value={role}>
                {role}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.role !== undefined && <FieldError>{errors.role}</FieldError>}
      </Field>
      {invitesSpecialist && (
        <SpecialistProfileFields
          profile={profile}
          onChange={setProfile}
          errors={{ areas: errors['specialist/areas'], room: errors['specialist/room'] }}
        />
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          Enviar invitación
        </Button>
      </DialogFooter>
    </form>
  )
}
