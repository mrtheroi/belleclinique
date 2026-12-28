import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CalendarClock, FolderOpen, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { SAVE_FAILED_MESSAGE } from '@/components/system/messages'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { validationErrors } from '@/lib/validation-errors'
import { formatPrice } from '@/modules/services/services-api'
import { AreaBadge } from '@/modules/specialists/area-badges'
import type { Specialist } from '@/modules/specialists/specialists-api'
import {
  type Appointment,
  type AppointmentStatus,
  type Reschedule,
  appointmentsQuery,
  dayTitle,
  rescheduleAppointment,
  updateAppointment,
} from './agenda-api'
import {
  APPOINTMENT_STATES,
  CANCELLABLE,
  MAY_NOT_SHOW,
  NEXT_STEP,
  REASSIGNABLE,
  RESCHEDULABLE,
} from './appointment-states'
import { AppointmentStatusBadge } from './appointment-status-badge'
import { busyUntil } from './day-grid'
import { ScheduleFields } from './schedule-fields'

type Change = { status: AppointmentStatus } | { specialist_id: string }

type AppointmentDetailDialogProps = {
  /** The appointment being looked at; `undefined` keeps the dialog closed. */
  appointment: Appointment | undefined
  /** Her appointments that day, to say who else is busy at that time. */
  dayAppointments: Appointment[]
  specialists: Specialist[]
  /** The clinic's today: an appointment cannot move to a day before it. */
  today: string
  timeNow: string
  canUpdate: boolean
  /** A specialist never hands her appointment to someone else, so she does not see «Atiende». */
  viewerIsSpecialist: boolean
  onClose: () => void
}

export function AppointmentDetailDialog({ appointment, onClose, ...rest }: AppointmentDetailDialogProps) {
  return (
    <Dialog open={appointment !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
        {appointment !== undefined && <AppointmentView appointment={appointment} onClose={onClose} {...rest} />}
      </DialogContent>
    </Dialog>
  )
}

/** The detail, or the form that reschedules it, in the same window as in the design. */
function AppointmentView({
  onClose,
  ...props
}: Omit<AppointmentDetailDialogProps, 'appointment'> & { appointment: Appointment }) {
  const [rescheduling, setRescheduling] = useState(false)
  return rescheduling ? (
    <RescheduleForm
      appointment={props.appointment}
      specialists={props.specialists}
      today={props.today}
      timeNow={props.timeNow}
      onBack={() => setRescheduling(false)}
      onDone={onClose}
    />
  ) : (
    <AppointmentDetail {...props} onReschedule={() => setRescheduling(true)} />
  )
}

function AppointmentDetail({
  appointment,
  dayAppointments,
  specialists,
  canUpdate,
  viewerIsSpecialist,
  onReschedule,
}: Omit<AppointmentDetailDialogProps, 'onClose' | 'today' | 'timeNow'> & {
  appointment: Appointment
  onReschedule: () => void
}) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const change = useMutation({
    mutationFn: (changes: Change) => updateAppointment(appointment.id, changes),
    onSuccess: (_, changes) => {
      void queryClient.invalidateQueries({ queryKey: ['appointments', appointment.date] })
      if ('status' in changes) {
        notify(`${appointment.client_name}: ${APPOINTMENT_STATES[changes.status].label.toLowerCase()}`)
      } else {
        const name = specialists.find((specialist) => specialist.id === changes.specialist_id)?.name ?? ''
        notify(`Ahora la atiende ${name}`)
      }
    },
  })
  const refused = Object.values(validationErrors(change.error))[0]
  const failure = change.error === null ? undefined : (refused ?? SAVE_FAILED_MESSAGE)

  const next = NEXT_STEP[appointment.status]
  const NextIcon = next === undefined ? undefined : APPOINTMENT_STATES[next.status].icon
  const NoShowIcon = APPOINTMENT_STATES.no_show.icon
  const CancelIcon = APPOINTMENT_STATES.cancelled.icon
  const attending = specialists.filter((specialist) => specialist.areas.includes(appointment.area))
  const others = dayAppointments.filter((item) => item.id !== appointment.id)
  const mayReassign =
    canUpdate && REASSIGNABLE.includes(appointment.status) && attending.some((s) => s.id !== appointment.specialist_id)

  return (
    <>
      <DialogHeader>
        <DialogTitle>{appointment.client_name}</DialogTitle>
        <DialogDescription>{`${dayTitle(appointment.date)}, ${appointment.starts_at}`}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-5 text-sm">
        <div className="flex gap-2">
          <AppointmentStatusBadge status={appointment.status} />
          <AreaBadge area={appointment.area} />
        </div>
        {failure !== undefined && (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        <dl className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-y-3 [&_dt]:text-muted-foreground">
          <dt>Servicio</dt>
          <dd>{appointment.service_name}</dd>
          <dt>Duración</dt>
          <dd>{`${appointment.duration_minutes} min`}</dd>
          {!viewerIsSpecialist && (
            <>
              <dt id="appointment-attends">Atiende</dt>
              <dd>
                {mayReassign ? (
                  <Select
                    value={appointment.specialist_id}
                    disabled={change.isPending}
                    onValueChange={(specialistId) => change.mutate({ specialist_id: specialistId })}
                  >
                    <SelectTrigger aria-labelledby="appointment-attends" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {!attending.some((specialist) => specialist.id === appointment.specialist_id) && (
                        // She no longer attends the area (or left the clinic), yet the appointment is still hers.
                        <SelectItem value={appointment.specialist_id}>{appointment.specialist_name}</SelectItem>
                      )}
                      {attending.map((specialist) => (
                        <SelectItem key={specialist.id} value={specialist.id}>
                          {busyUntil(others, specialist.id, appointment.starts_at, appointment.duration_minutes) !==
                          null
                            ? `${specialist.name} (ocupada)`
                            : specialist.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  appointment.specialist_name
                )}
              </dd>
            </>
          )}
          <dt>Lugar</dt>
          <dd>{appointment.room}</dd>
          <dt>Precio</dt>
          <dd className="tabular-nums">{formatPrice(appointment.price)}</dd>
        </dl>
      </div>
      <DialogFooter className="flex-wrap gap-2 sm:justify-start">
        {canUpdate && next !== undefined && NextIcon !== undefined && (
          <Button disabled={change.isPending} onClick={() => change.mutate({ status: next.status })}>
            <NextIcon aria-hidden />
            {next.label}
          </Button>
        )}
        {canUpdate && !viewerIsSpecialist && RESCHEDULABLE.includes(appointment.status) && (
          <Button variant="outline" disabled={change.isPending} onClick={onReschedule}>
            <CalendarClock aria-hidden />
            Reagendar
          </Button>
        )}
        {canUpdate && MAY_NOT_SHOW.includes(appointment.status) && (
          <Button variant="outline" disabled={change.isPending} onClick={() => change.mutate({ status: 'no_show' })}>
            <NoShowIcon aria-hidden />
            Marcar que no asistió
          </Button>
        )}
        {canUpdate && !viewerIsSpecialist && CANCELLABLE.includes(appointment.status) && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                className="border-destructive text-destructive hover:bg-destructive-soft hover:text-destructive"
                disabled={change.isPending}
              >
                <CancelIcon aria-hidden />
                Cancelar cita
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{`¿Cancelar la cita de ${appointment.client_name}?`}</AlertDialogTitle>
                <AlertDialogDescription>
                  {`Las ${appointment.starts_at} con ${appointment.specialist_name} quedan libres para otra cita.`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Volver</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => change.mutate({ status: 'cancelled' })}>
                  Cancelar cita
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        {appointment.can_view_client && (
          <Button variant="outline" asChild>
            <Link to="/pacientes/$clientId" params={{ clientId: appointment.client_id }}>
              <FolderOpen aria-hidden />
              Abrir expediente
            </Link>
          </Button>
        )}
      </DialogFooter>
    </>
  )
}

function RescheduleForm({
  appointment,
  specialists,
  today,
  timeNow,
  onBack,
  onDone,
}: {
  appointment: Appointment
  specialists: Specialist[]
  today: string
  timeNow: string
  onBack: () => void
  onDone: () => void
}) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [date, setDate] = useState(appointment.date)
  const [time, setTime] = useState(appointment.starts_at)
  const [picked, setPicked] = useState<string | null>(null)
  const attending = specialists.filter((specialist) => specialist.areas.includes(appointment.area))
  // Unless she picks someone, it stays with hers; if hers no longer attends the area, with the only one who does.
  const specialistId =
    picked ??
    (attending.some((specialist) => specialist.id === appointment.specialist_id) || attending.length !== 1
      ? appointment.specialist_id
      : attending[0]!.id)
  // Who is free then, leaving aside this appointment, which is the one moving.
  const { data: thatDay } = useQuery({ ...appointmentsQuery(date), enabled: attending.length > 1 && date !== '' })
  const others = thatDay?.filter((item) => item.id !== appointment.id)
  const move = useMutation({
    mutationFn: (changes: Reschedule) => rescheduleAppointment(appointment.id, changes),
    onSuccess: (_, changes) => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] })
      const name = specialists.find((specialist) => specialist.id === changes.specialist_id)?.name ?? ''
      notify(
        `Cita de ${appointment.client_name} movida al ${dayTitle(changes.date).toLowerCase()} a las ${changes.time} con ${name}`,
      )
      onDone()
    },
  })
  const errors = validationErrors(move.error)
  const unchanged =
    date === appointment.date && time === appointment.starts_at && specialistId === appointment.specialist_id

  return (
    <>
      <DialogHeader>
        <DialogTitle>Reagendar cita</DialogTitle>
        <DialogDescription>Conserva el servicio, la duración y el precio.</DialogDescription>
      </DialogHeader>
      <form
        className="grid gap-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          move.mutate({ date, time, specialist_id: specialistId })
        }}
      >
        {move.error !== null && Object.keys(errors).length === 0 && (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{SAVE_FAILED_MESSAGE}</AlertDescription>
          </Alert>
        )}
        <dl className="grid grid-cols-2 gap-4 text-sm [&_dt]:text-muted-foreground">
          <div>
            <dt>Paciente</dt>
            <dd className="mt-0.5 font-medium">{appointment.client_name}</dd>
          </div>
          <div>
            <dt>Servicio</dt>
            <dd className="mt-0.5 font-medium">{`${appointment.service_name}, ${appointment.duration_minutes} min`}</dd>
          </div>
        </dl>
        <fieldset disabled={move.isPending} className="grid gap-4">
          <ScheduleFields
            today={today}
            timeNow={timeNow}
            date={date}
            onDateChange={setDate}
            time={time}
            onTimeChange={setTime}
            attending={attending}
            specialistId={specialistId}
            onPick={setPicked}
            minutes={appointment.duration_minutes}
            dayAppointments={others}
            errors={errors}
          />
          {attending.length <= 1 && errors.specialist_id !== undefined && (
            <p className="text-sm text-destructive">{errors.specialist_id}</p>
          )}
        </fieldset>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onBack} disabled={move.isPending}>
            Cancelar
          </Button>
          <Button type="submit" disabled={move.isPending || unchanged}>
            Reagendar cita
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}
