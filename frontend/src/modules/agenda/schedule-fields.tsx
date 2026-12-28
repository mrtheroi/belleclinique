import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Specialist } from '@/modules/specialists/specialists-api'
import type { Appointment } from './agenda-api'
import { CLOSES_AT_HOUR, OPENS_AT_HOUR, busyUntil, timeOf } from './day-grid'

/** 09:00 to 17:45, every quarter of an hour. */
const TIMES = Array.from({ length: (CLOSES_AT_HOUR - OPENS_AT_HOUR) * 4 }, (_, index) =>
  timeOf(OPENS_AT_HOUR * 60 + index * 15),
)

type ScheduleFieldsProps = {
  today: string
  /** The time at the clinic now: today, the hours before it are gone. */
  timeNow: string
  date: string
  onDateChange: (date: string) => void
  time: string
  onTimeChange: (time: string) => void
  /** Who attends the area of the service; she chooses among them only when there is more than one. */
  attending: Specialist[]
  specialistId: string | undefined
  onPick: (specialistId: string) => void
  minutes: number
  /** Her other appointments that day, to say who is free at that time; `undefined` until they load. */
  dayAppointments: Appointment[] | undefined
  /** Set when a specialist looks: the server shows her only her own appointments, so only her availability is known. */
  viewerSpecialistId?: string | undefined
  inChargeId?: string | undefined
  errors: { date?: string | undefined; time?: string | undefined; specialist_id?: string | undefined }
}

/** «Fecha», «Hora» and «Especialista», as booking and rescheduling ask them. */
export function ScheduleFields({
  today,
  timeNow,
  date,
  onDateChange,
  time,
  onTimeChange,
  attending,
  specialistId,
  onPick,
  minutes,
  dayAppointments,
  viewerSpecialistId,
  inChargeId,
  errors,
}: ScheduleFieldsProps) {
  // The chosen time stays listed even if it passed, so the field never shows empty; the server says why it is refused.
  const times = TIMES.filter((option) => date !== today || option >= timeNow || option === time)
  return (
    <>
      <div className="grid grid-cols-2 items-start gap-4">
        <Field data-invalid={errors.date !== undefined}>
          <FieldLabel htmlFor="appointment-date">Fecha</FieldLabel>
          <Input
            id="appointment-date"
            type="date"
            min={today}
            aria-invalid={errors.date !== undefined}
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
          />
          <FieldError>{errors.date}</FieldError>
        </Field>
        <Field data-invalid={errors.time !== undefined}>
          <FieldLabel htmlFor="appointment-time">Hora</FieldLabel>
          <Select value={time} onValueChange={onTimeChange}>
            <SelectTrigger id="appointment-time" aria-invalid={errors.time !== undefined}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {times.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError>{errors.time}</FieldError>
        </Field>
      </div>
      {attending.length > 1 && (
        <Field data-invalid={errors.specialist_id !== undefined}>
          <FieldLabel id="appointment-specialist">Especialista</FieldLabel>
          <RadioGroup aria-labelledby="appointment-specialist" value={specialistId ?? ''} onValueChange={onPick}>
            {attending.map((candidate) => (
              <Label key={candidate.id} className="flex items-center gap-3 rounded-md border px-3 py-2.5 font-normal">
                <RadioGroupItem
                  value={candidate.id}
                  aria-labelledby={`appointment-specialist-${candidate.id}`}
                  aria-describedby={`appointment-specialist-${candidate.id}-status`}
                />
                <span id={`appointment-specialist-${candidate.id}`} className="flex-1">
                  {candidate.name}
                </span>
                <span id={`appointment-specialist-${candidate.id}-status`} className="text-xs text-muted-foreground">
                  {[
                    viewerSpecialistId === undefined || viewerSpecialistId === candidate.id
                      ? availability(dayAppointments, candidate.id, time, minutes)
                      : '',
                    ...(candidate.id === inChargeId ? ['a cargo del paciente'] : []),
                  ]
                    .filter((part) => part !== '')
                    .join(', ')}
                </span>
              </Label>
            ))}
          </RadioGroup>
          <FieldError>{errors.specialist_id}</FieldError>
        </Field>
      )}
    </>
  )
}

/** «Libre» or «Ocupada hasta 16:00»; nothing until her agenda of that day has loaded. */
function availability(
  appointments: Appointment[] | undefined,
  specialistId: string,
  time: string,
  minutes: number,
): string {
  if (appointments === undefined) return ''
  const until = busyUntil(appointments, specialistId, time, minutes)
  return until === null ? 'Libre' : `Ocupada hasta ${until}`
}
