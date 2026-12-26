import { TriangleAlert } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { AREAS, type Area, areaLabel } from './areas'

export type SpecialistProfile = { areas: Area[]; room: string }
export type SpecialistErrors = { areas?: string | undefined; room?: string | undefined }

/** Who the dialog is about: her name and role, and her profile and patients when she already is one. */
export type SpecialistDialogUser = {
  name: string
  role: string
  /** The role she gets along with the profile, when the dialog opened from choosing it. */
  newRole?: string
  specialist: (SpecialistProfile & { patients: number }) | null
}

/** Another specialist: who can take her patients, and whose room may be shared. */
export type OtherSpecialist = { id: string; name: string; room: string }

/** What removing her decides: who keeps her patients (`null`: nobody) and, when hers is «Especialista», her new role. */
export type SpecialistRemoval = { handOverTo?: string | null; role?: string }
export type RemovalErrors = { handOverTo?: string | undefined; role?: string | undefined }

/** Roles someone can keep once she is no longer a specialist. */
const ROLES_AFTER_REMOVAL = ['Asistente', 'Administración'] as const
const NOBODY = 'nobody'

type SpecialistDialogProps = {
  user: SpecialistDialogUser | null
  others: OtherSpecialist[]
  onClose: () => void
  onSubmit: (profile: SpecialistProfile) => void
  onRemove: (removal: SpecialistRemoval) => void
  errors: SpecialistErrors
  removalErrors: RemovalErrors
  formError?: string | undefined
  isSubmitting: boolean
}

export function SpecialistDialog({ user, onClose, isSubmitting, ...rest }: SpecialistDialogProps) {
  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {user !== null && <SpecialistDialogBody user={user} onClose={onClose} isSubmitting={isSubmitting} {...rest} />}
      </DialogContent>
    </Dialog>
  )
}

function SpecialistDialogBody({
  user,
  others,
  onClose,
  onSubmit,
  onRemove,
  errors,
  removalErrors,
  formError,
  isSubmitting,
}: SpecialistDialogProps & { user: SpecialistDialogUser }) {
  const [removing, setRemoving] = useState(false)

  if (removing && user.specialist !== null) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Quitar a {user.name} como especialista</DialogTitle>
          <DialogDescription>
            Su cuenta se conserva. Deja de tener columna en la Agenda y de recibir citas.
          </DialogDescription>
        </DialogHeader>
        <RemovalForm
          user={user}
          patients={user.specialist.patients}
          others={others}
          onBack={() => setRemoving(false)}
          onRemove={onRemove}
          errors={removalErrors}
          formError={formError}
          isSubmitting={isSubmitting}
        />
      </>
    )
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{user.specialist === null ? 'Marcar como especialista' : 'Editar especialista'}</DialogTitle>
        <DialogDescription>
          {user.specialist === null
            ? `${user.name} tendrá su columna en la Agenda y podrá tener pacientes a su cargo. ${roleSentence(user)}`
            : 'Las áreas deciden qué citas puede recibir.'}
        </DialogDescription>
      </DialogHeader>
      <SpecialistForm
        user={user}
        others={others}
        onCancel={onClose}
        onSubmit={onSubmit}
        errors={errors}
        formError={formError}
        isSubmitting={isSubmitting}
        onRemove={() => setRemoving(true)}
      />
    </>
  )
}

type SpecialistFormProps = Pick<
  SpecialistDialogProps,
  'others' | 'onSubmit' | 'errors' | 'formError' | 'isSubmitting'
> & {
  user: SpecialistDialogUser
  onCancel: () => void
  onRemove: () => void
}

function SpecialistForm({
  user,
  others,
  onCancel,
  onSubmit,
  onRemove,
  errors,
  formError,
  isSubmitting,
}: SpecialistFormProps) {
  const [profile, setProfile] = useState<SpecialistProfile>(
    user.specialist === null ? { areas: [], room: '' } : { areas: user.specialist.areas, room: user.specialist.room },
  )

  const typedRoom = profile.room.trim().toLowerCase()
  const sharedWith = typedRoom === '' ? undefined : others.find((other) => other.room.toLowerCase() === typedRoom)

  function toggle(area: Area) {
    const areas = profile.areas.includes(area)
      ? profile.areas.filter((each) => each !== area)
      : [...profile.areas, area]
    setProfile({ ...profile, areas: AREAS.filter((each) => areas.includes(each)) })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit({ areas: profile.areas, room: profile.room.trim() })
  }

  return (
    <form className="grid gap-5" noValidate onSubmit={handleSubmit}>
      {formError !== undefined && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
      <fieldset disabled={isSubmitting} className="grid gap-5">
        <div>
          <span id="specialist-areas" className="mb-2 block text-sm font-medium">
            Áreas que atiende
          </span>
          <div role="group" aria-labelledby="specialist-areas" className="grid gap-2 sm:grid-cols-3">
            {AREAS.map((area) => {
              const checked = profile.areas.includes(area)
              return (
                <label
                  key={area}
                  className={cn(
                    'flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm',
                    checked && 'border-primary bg-secondary font-medium text-secondary-foreground',
                    errors.areas !== undefined && 'border-destructive',
                  )}
                >
                  <Checkbox checked={checked} onCheckedChange={() => toggle(area)} />
                  {areaLabel(area)}
                </label>
              )
            })}
          </div>
          {errors.areas !== undefined && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {errors.areas}
            </p>
          )}
        </div>
        <Field data-invalid={errors.room !== undefined}>
          <FieldLabel htmlFor="specialist-room">Cabina o consultorio</FieldLabel>
          <Input
            id="specialist-room"
            placeholder="Consultorio 1"
            value={profile.room}
            aria-invalid={errors.room !== undefined}
            onChange={(event) => setProfile({ ...profile, room: event.target.value })}
          />
          {errors.room !== undefined && <FieldError>{errors.room}</FieldError>}
          {sharedWith !== undefined && (
            <p className="text-sm text-muted-foreground">También la usa {sharedWith.name}.</p>
          )}
        </Field>
        {user.specialist !== null && (
          <p className="text-sm text-muted-foreground">{patientsLabel(user.specialist.patients)} a su cargo</p>
        )}
      </fieldset>
      <DialogFooter>
        {user.specialist !== null && (
          <Button
            type="button"
            variant="ghost"
            className="mr-auto text-destructive hover:text-destructive"
            onClick={onRemove}
            disabled={isSubmitting}
          >
            Quitar como especialista
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {user.specialist === null ? 'Marcar como especialista' : 'Guardar cambios'}
        </Button>
      </DialogFooter>
    </form>
  )
}

function patientsLabel(patients: number): string {
  return `${patients} ${patients === 1 ? 'paciente' : 'pacientes'}`
}

type RemovalFormProps = Pick<SpecialistDialogProps, 'others' | 'onRemove' | 'formError' | 'isSubmitting'> & {
  user: SpecialistDialogUser
  patients: number
  onBack: () => void
  errors: RemovalErrors
}

function RemovalForm({ user, patients, others, onBack, onRemove, errors, formError, isSubmitting }: RemovalFormProps) {
  const [handOverTo, setHandOverTo] = useState<string | undefined>(undefined)
  const [role, setRole] = useState<string | undefined>(undefined)
  const needsRole = user.role === 'Especialista'

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onRemove({
      ...(patients > 0 && handOverTo !== undefined ? { handOverTo: handOverTo === NOBODY ? null : handOverTo } : {}),
      ...(needsRole && role !== undefined ? { role } : {}),
    })
  }

  return (
    <form className="grid gap-5" noValidate onSubmit={handleSubmit}>
      {formError !== undefined && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
      <fieldset disabled={isSubmitting} className="grid gap-5">
        {patients > 0 && (
          <Field data-invalid={errors.handOverTo !== undefined}>
            <FieldLabel htmlFor="specialist-hand-over">Pasar sus {patientsLabel(patients)} a</FieldLabel>
            <Select value={handOverTo ?? ''} onValueChange={setHandOverTo}>
              <SelectTrigger id="specialist-hand-over" aria-invalid={errors.handOverTo !== undefined}>
                <SelectValue placeholder="Elige a quién" />
              </SelectTrigger>
              <SelectContent>
                {others.map((other) => (
                  <SelectItem key={other.id} value={other.id}>
                    {other.name}
                  </SelectItem>
                ))}
                <SelectItem value={NOBODY}>Dejarlos sin especialista a cargo</SelectItem>
              </SelectContent>
            </Select>
            {errors.handOverTo !== undefined && <FieldError>{errors.handOverTo}</FieldError>}
          </Field>
        )}
        {needsRole && (
          <Field data-invalid={errors.role !== undefined}>
            <FieldLabel htmlFor="specialist-new-role">Nuevo rol de su cuenta</FieldLabel>
            <Select value={role ?? ''} onValueChange={setRole}>
              <SelectTrigger id="specialist-new-role" aria-invalid={errors.role !== undefined}>
                <SelectValue placeholder="Elige un rol" />
              </SelectTrigger>
              <SelectContent>
                {ROLES_AFTER_REMOVAL.map((each) => (
                  <SelectItem key={each} value={each}>
                    {each}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.role !== undefined && <FieldError>{errors.role}</FieldError>}
          </Field>
        )}
      </fieldset>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onBack} disabled={isSubmitting}>
          Volver
        </Button>
        <Button type="submit" variant="destructive" disabled={isSubmitting}>
          Quitar como especialista
        </Button>
      </DialogFooter>
    </form>
  )
}

function roleSentence(user: SpecialistDialogUser): string {
  return user.newRole === undefined ? `Su rol sigue siendo ${user.role}.` : `Su rol será ${user.newRole}.`
}
