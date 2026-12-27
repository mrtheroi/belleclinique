import { useQuery } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { SYSTEM_UNAVAILABLE_MESSAGE } from '@/components/system/messages'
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
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { type Client, clientsQuery, formatPhone } from '@/modules/clients/clients-api'
import { type Service, formatPrice } from '@/modules/services/services-api'
import { areaLabel } from '@/modules/specialists/areas'
import type { Specialist } from '@/modules/specialists/specialists-api'
import { type Appointment, type NewAppointment, appointmentsQuery } from './agenda-api'
import { CLOSES_AT_HOUR, OPENS_AT_HOUR, busyUntil, timeOf } from './day-grid'

export type NewAppointmentErrors = Partial<Record<keyof NewAppointment, string>>

/** 09:00 to 17:45, every quarter of an hour. */
const TIMES = Array.from({ length: (CLOSES_AT_HOUR - OPENS_AT_HOUR) * 4 }, (_, index) =>
  timeOf(OPENS_AT_HOUR * 60 + index * 15),
)

type NewAppointmentDialogProps = {
  open: boolean
  /** The day it starts on: the agenda's, or today when the agenda is on a past day. */
  date: string
  today: string
  /** The time it starts on: 15:00, or the free hour it was opened from. */
  time: string
  services: Service[]
  specialists: Specialist[]
  /** Set when a specialist books: the server shows her only her own appointments, so only her availability is known. */
  viewerSpecialistId?: string | undefined
  onClose: () => void
  onSubmit: (appointment: NewAppointment, names: { patient: string; specialist: string }) => void
  errors: NewAppointmentErrors
  formError?: string | undefined
  isSubmitting: boolean
}

export function NewAppointmentDialog({ open, onClose, isSubmitting, ...rest }: NewAppointmentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isSubmitting && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
        {open && <NewAppointmentForm onClose={onClose} isSubmitting={isSubmitting} {...rest} />}
      </DialogContent>
    </Dialog>
  )
}

function NewAppointmentForm({
  date: startDate,
  today,
  time: startTime,
  services,
  specialists,
  viewerSpecialistId,
  onClose,
  onSubmit,
  errors,
  formError,
  isSubmitting,
}: Omit<NewAppointmentDialogProps, 'open'>) {
  const [patient, setPatient] = useState<Client | null>(null)
  const [serviceId, setServiceId] = useState('')
  const [date, setDate] = useState(startDate)
  const [time, setTime] = useState(startTime)
  const [picked, setPicked] = useState<string | null>(null)

  const service = services.find((candidate) => candidate.id === serviceId)
  const attending =
    service === undefined ? [] : specialists.filter((specialist) => specialist.areas.includes(service.area))
  const inCharge = attending.find((specialist) => specialist.id === patient?.specialist?.id)
  // Unless she picks someone, it goes with the one in charge of the patient, or the only one who attends the area.
  const specialist =
    attending.find((candidate) => candidate.id === picked) ??
    inCharge ??
    (attending.length === 1 ? attending[0] : undefined)
  const nobodyAttends = service !== undefined && attending.length === 0
  // Her agenda of that day says who is free at that time; only worth asking when she has to choose.
  const { data: dayAppointments } = useQuery({
    ...appointmentsQuery(date),
    enabled: attending.length > 1 && date !== '',
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit(
      {
        client_id: patient?.id ?? null,
        service_id: service?.id ?? null,
        specialist_id: specialist?.id ?? null,
        date,
        time,
      },
      { patient: patient?.name ?? '', specialist: specialist?.name ?? '' },
    )
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Nueva cita</DialogTitle>
        <DialogDescription>La duración y el precio salen del servicio.</DialogDescription>
      </DialogHeader>
      <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
        {formError !== undefined && (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}
        <fieldset disabled={isSubmitting} className="grid gap-4">
          <PatientField
            patient={patient}
            onChange={(next) => {
              setPatient(next)
              setPicked(null)
            }}
            error={errors.client_id}
          />
          <Field data-invalid={errors.service_id !== undefined}>
            <FieldLabel htmlFor="appointment-service">Servicio</FieldLabel>
            <Select
              value={serviceId}
              onValueChange={(value) => {
                setServiceId(value)
                setPicked(null)
              }}
            >
              <SelectTrigger id="appointment-service" aria-invalid={errors.service_id !== undefined}>
                <SelectValue placeholder="Elige un servicio" />
              </SelectTrigger>
              <SelectContent>
                {services
                  .filter((candidate) => candidate.is_active)
                  .map((candidate) => (
                    <SelectItem key={candidate.id} value={candidate.id}>
                      {`${candidate.name}, ${candidate.duration_minutes} min`}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <FieldError>{errors.service_id}</FieldError>
          </Field>
          <div className="grid grid-cols-2 items-start gap-4">
            <Field data-invalid={errors.date !== undefined}>
              <FieldLabel htmlFor="appointment-date">Fecha</FieldLabel>
              <Input
                id="appointment-date"
                type="date"
                min={today}
                aria-invalid={errors.date !== undefined}
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
              <FieldError>{errors.date}</FieldError>
            </Field>
            <Field data-invalid={errors.time !== undefined}>
              <FieldLabel htmlFor="appointment-time">Hora</FieldLabel>
              <Select value={time} onValueChange={setTime}>
                <SelectTrigger id="appointment-time" aria-invalid={errors.time !== undefined}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIMES.map((option) => (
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
              <RadioGroup
                aria-labelledby="appointment-specialist"
                value={specialist?.id ?? ''}
                onValueChange={setPicked}
              >
                {attending.map((candidate) => (
                  <Label
                    key={candidate.id}
                    className="flex items-center gap-3 rounded-md border px-3 py-2.5 font-normal"
                  >
                    <RadioGroupItem
                      value={candidate.id}
                      aria-labelledby={`appointment-specialist-${candidate.id}`}
                      aria-describedby={`appointment-specialist-${candidate.id}-status`}
                    />
                    <span id={`appointment-specialist-${candidate.id}`} className="flex-1">
                      {candidate.name}
                    </span>
                    <span
                      id={`appointment-specialist-${candidate.id}-status`}
                      className="text-xs text-muted-foreground"
                    >
                      {[
                        viewerSpecialistId === undefined || viewerSpecialistId === candidate.id
                          ? availability(dayAppointments, candidate.id, time, service?.duration_minutes ?? 0)
                          : '',
                        ...(candidate.id === patient?.specialist?.id ? ['a cargo del paciente'] : []),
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
          {attending.length <= 1 && errors.specialist_id !== undefined && (
            <p className="text-sm text-destructive">{errors.specialist_id}</p>
          )}
          {service !== undefined && specialist !== undefined && (
            <div role="group" aria-label="Resumen" className="grid gap-1 rounded-md bg-secondary px-3 py-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span>{`${specialist.name}, ${specialist.room}`}</span>
                <span className="font-medium tabular-nums">{formatPrice(service.price)}</span>
              </div>
              {patient?.specialist != null && patient.specialist.id !== specialist.id && (
                <p className="text-muted-foreground">
                  {`${patient.specialist.name} es su especialista a cargo. ${specialist.name} podrá ver su expediente el día de la cita, hasta que termine.`}
                </p>
              )}
            </div>
          )}
          {nobodyAttends && (
            <Alert>
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>
                {`Ninguna especialista atiende ${areaLabel(service.area).toLowerCase()}. Administración puede asignar esa área en Usuarios.`}
              </AlertDescription>
            </Alert>
          )}
        </fieldset>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting || nobodyAttends}>
            Agendar cita
          </Button>
        </DialogFooter>
      </form>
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

/** Finds the patient by name or phone, as the patient list does. */
function PatientField({
  patient,
  onChange,
  error,
}: {
  patient: Client | null
  onChange: (patient: Client | null) => void
  error: string | undefined
}) {
  const [search, setSearch] = useState('')
  const term = search.trim()
  const {
    data: found,
    error: searchError,
    isFetching,
    refetch,
  } = useQuery({ ...clientsQuery(1, term), enabled: patient === null && term.length >= 2 })

  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel htmlFor="appointment-patient">Paciente</FieldLabel>
      {patient === null ? (
        <>
          <Input
            id="appointment-patient"
            type="search"
            placeholder="Busca por nombre o teléfono"
            autoComplete="off"
            aria-invalid={error !== undefined}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {term.length >= 2 && searchError !== null && (
            <div role="alert" className="flex items-center justify-between gap-3 text-sm text-destructive">
              <span>{SYSTEM_UNAVAILABLE_MESSAGE}</span>
              <Button type="button" size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>
                Reintentar
              </Button>
            </div>
          )}
          {term.length >= 2 && found !== undefined && (
            <div className="grid max-h-48 gap-1 overflow-y-auto">
              {found.clients.length === 0 ? (
                <p className="px-1 text-sm text-muted-foreground">
                  Nadie coincide con “{term}”. Revisa el nombre o prueba con el teléfono.
                </p>
              ) : (
                found.clients.map((candidate) => (
                  <button
                    key={candidate.id}
                    type="button"
                    className="flex items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-secondary"
                    onClick={() => onChange(candidate)}
                  >
                    <span className="font-medium">{candidate.name}</span>
                    <span className="text-muted-foreground tabular-nums">{formatPhone(candidate.phone)}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </>
      ) : (
        <div className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
          <span className="font-medium">{patient.name}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            Cambiar
          </Button>
        </div>
      )}
      <FieldError>{error}</FieldError>
    </Field>
  )
}
