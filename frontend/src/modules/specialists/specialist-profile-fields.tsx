import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { AREAS, type Area, areaLabel } from './areas'

type Profile = { areas: Area[]; room: string }

type SpecialistProfileFieldsProps = {
  profile: Profile
  onChange: (profile: Profile) => void
  errors: { areas?: string | undefined; room?: string | undefined }
  /** Other specialists' rooms, to tell when the typed one is shared. */
  others?: { name: string; room: string }[]
}

/** «Áreas que atiende» and «Cabina o consultorio», as marking, editing or inviting a specialist asks for them. */
export function SpecialistProfileFields({ profile, onChange, errors, others = [] }: SpecialistProfileFieldsProps) {
  const typedRoom = profile.room.trim().toLowerCase()
  const sharedWith = typedRoom === '' ? undefined : others.find((other) => other.room.toLowerCase() === typedRoom)

  function toggle(area: Area) {
    const areas = profile.areas.includes(area)
      ? profile.areas.filter((each) => each !== area)
      : [...profile.areas, area]
    onChange({ ...profile, areas: AREAS.filter((each) => areas.includes(each)) })
  }

  return (
    <>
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
          onChange={(event) => onChange({ ...profile, room: event.target.value })}
        />
        {errors.room !== undefined && <FieldError>{errors.room}</FieldError>}
        {sharedWith !== undefined && <p className="text-sm text-muted-foreground">También la usa {sharedWith.name}.</p>}
      </Field>
    </>
  )
}
