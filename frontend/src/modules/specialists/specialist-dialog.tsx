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
import { cn } from '@/lib/utils'
import { AREAS, type Area, areaLabel } from './areas'

export type SpecialistProfile = { areas: Area[]; room: string }
export type SpecialistErrors = { areas?: string | undefined; room?: string | undefined }

/** Who the dialog is about: her name and role, and her profile when she already has one. */
export type SpecialistDialogUser = { name: string; role: string; specialist: SpecialistProfile | null }

/** Another specialist and her room, to tell when a room is shared. */
export type RoomOfSomeoneElse = { name: string; room: string }

type SpecialistDialogProps = {
  user: SpecialistDialogUser | null
  others: RoomOfSomeoneElse[]
  onClose: () => void
  onSubmit: (profile: SpecialistProfile) => void
  errors: SpecialistErrors
  formError?: string | undefined
  isSubmitting: boolean
}

export function SpecialistDialog({
  user,
  others,
  onClose,
  onSubmit,
  errors,
  formError,
  isSubmitting,
}: SpecialistDialogProps) {
  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {user !== null && (
          <>
            <DialogHeader>
              <DialogTitle>{user.specialist === null ? 'Marcar como especialista' : 'Editar especialista'}</DialogTitle>
              <DialogDescription>
                {user.specialist === null
                  ? `${user.name} tendrá su columna en la Agenda y podrá tener pacientes a su cargo. Su rol sigue siendo ${user.role}.`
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
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

type SpecialistFormProps = Omit<SpecialistDialogProps, 'user' | 'onClose'> & {
  user: SpecialistDialogUser
  onCancel: () => void
}

function SpecialistForm({ user, others, onCancel, onSubmit, errors, formError, isSubmitting }: SpecialistFormProps) {
  const [profile, setProfile] = useState<SpecialistProfile>(user.specialist ?? { areas: [], room: '' })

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
      </fieldset>
      <DialogFooter>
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
