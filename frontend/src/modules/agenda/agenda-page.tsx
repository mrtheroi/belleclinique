import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { es } from 'react-day-picker/locale'
import { useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { PageHeader } from '@/components/page-header'
import { SAVE_FAILED_MESSAGE, SYSTEM_UNAVAILABLE_MESSAGE } from '@/components/system/messages'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Card } from '@/components/ui/card'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { validationErrors } from '@/lib/validation-errors'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import { servicesQuery } from '@/modules/services/services-api'
import { AREAS, type Area, areaLabel, areasPhrase } from '@/modules/specialists/areas'
import { specialistsQuery } from '@/modules/specialists/specialists-api'
import {
  type Appointment,
  type NewAppointment,
  appointmentsQuery,
  bookAppointment,
  calendarDay,
  clinicClock,
  dayTitle,
  isoDate,
  minutesOf,
  nextOpenDay,
  shortDay,
} from './agenda-api'
import { AppointmentBlock } from './appointment-block'
import { AppointmentDetailDialog } from './appointment-detail-dialog'
import { CLOSES_AT_HOUR, HOUR_HEIGHT, OPENS_AT_HOUR, lanesOf, offsetOf } from './day-grid'
import { DaySidePanel } from './day-side-panel'
import { NewAppointmentDialog } from './new-appointment-dialog'
import { useNow } from './use-now'

const EVERY_AREA = 'all'
// The column headers are h-16.
const HEADER_HEIGHT = 64

type Column = { id: string; name: string; detail: string; appointments: Appointment[] }

function citas(count: number): string {
  return count === 1 ? '1 cita' : `${count} citas`
}

export function AgendaPage() {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const now = useNow()
  const { date: today, time: timeNow } = clinicClock(now)
  const [day, setDay] = useState(today)
  const [area, setArea] = useState<Area | typeof EVERY_AREA>(EVERY_AREA)
  const [picking, setPicking] = useState(false)
  const { data: specialists, error: specialistsError } = useQuery(specialistsQuery)
  const { data: appointments, error: appointmentsError } = useQuery(appointmentsQuery(day))
  // Booking picks a patient and a service, so it needs to see both.
  const canBook = ['appointments.create', 'clients.view', 'services.view'].every((permission) => can(me, permission))
  const {
    data: services,
    error: servicesError,
    refetch: refetchServices,
  } = useQuery({ ...servicesQuery, enabled: canBook })
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [booking, setBooking] = useState<{ date: string; time: string } | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const book = useMutation({
    mutationFn: ({ appointment }: { appointment: NewAppointment; names: { patient: string; specialist: string } }) =>
      bookAppointment(appointment),
    onSuccess: (_, { appointment, names }) => {
      void queryClient.invalidateQueries({ queryKey: ['appointments', appointment.date] })
      setBooking(null)
      setDay(appointment.date)
      notify(`Cita agendada para ${names.patient} a las ${appointment.time} con ${names.specialist}`)
    },
  })
  function openBooking(date: string, time: string) {
    // Without its services it cannot book: say so and load them again for the next try.
    if (services === undefined) {
      notify(SYSTEM_UNAVAILABLE_MESSAGE, 'error')
      void refetchServices()
      return
    }
    book.reset()
    setBooking({ date, time })
  }
  const bookErrors = validationErrors(book.error)
  const bookFailed = book.error !== null && Object.keys(bookErrors).length === 0
  const mine = me?.role === 'Especialista'

  const error = specialistsError ?? appointmentsError
  if (error) {
    return <ScreenLoadError title="Agenda" error={error} />
  }

  const ofDay = appointments ?? []
  const listed = (specialists ?? []).filter((specialist) => !mine || specialist.id === me?.id)
  // Someone who no longer attends keeps her column while she still has appointments that day.
  const former = [...new Map(ofDay.map((item) => [item.specialist_id, item.specialist_name])).entries()].filter(
    ([id]) => !listed.some((specialist) => specialist.id === id),
  )
  const everyColumn: (Column & { areas: readonly Area[]; lanes: ReturnType<typeof lanesOf> })[] = [
    ...listed.map((specialist) => ({
      id: specialist.id,
      name: specialist.name,
      areas: specialist.areas,
      detail: `${areasPhrase(specialist.areas)}, ${specialist.room.toLowerCase()}`,
      appointments: [],
    })),
    ...former.map(([id, name]) => ({
      id,
      name,
      // She has no profile any more: the areas of her appointments that day stand for hers.
      areas: [...new Set(ofDay.filter((item) => item.specialist_id === id).map((item) => item.area))],
      detail: 'Ya no es especialista',
      appointments: [],
    })),
  ].map((column) => {
    const ofColumn = ofDay.filter((item) => item.specialist_id === column.id)
    return { ...column, appointments: ofColumn, lanes: lanesOf(ofColumn) }
  })
  const columns = everyColumn.filter((column) => area === EVERY_AREA || column.areas.includes(area))
  const shown = columns.flatMap((column) => column.appointments)
  const pending = shown.filter((item) => item.status === 'pending').length
  const subtitle =
    appointments === undefined
      ? undefined
      : shown.length === 0
        ? mine
          ? 'Tu agenda: sin citas este día'
          : 'Sin citas agendadas'
        : `${mine ? 'Tu agenda: ' : ''}${citas(shown.length)}, ${pending} por confirmar`
  const minutesNow = minutesOf(timeNow)
  const showsNow = day === today && minutesNow >= OPENS_AT_HOUR * 60 && minutesNow < CLOSES_AT_HOUR * 60
  const hours = Array.from({ length: CLOSES_AT_HOUR - OPENS_AT_HOUR }, (_, index) => OPENS_AT_HOUR + index)
  const gridHeight = hours.length * HOUR_HEIGHT + 10

  return (
    <div className="space-y-6">
      <PageHeader title={dayTitle(day)} {...(subtitle === undefined ? {} : { subtitle })}>
        {/* Stays while it narrows the day, so it can always be undone. */}
        {(everyColumn.length > 1 || area !== EVERY_AREA) && (
          <Select value={area} onValueChange={(value) => setArea(value as Area | typeof EVERY_AREA)}>
            <SelectTrigger aria-label="Área" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={EVERY_AREA}>Todas las áreas</SelectItem>
              {AREAS.map((option) => (
                <SelectItem key={option} value={option}>
                  {areaLabel(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button variant="outline" size="icon" aria-label="Día anterior" onClick={() => setDay(nextOpenDay(day, -1))}>
          <ChevronLeft />
        </Button>
        <Popover open={picking} onOpenChange={setPicking}>
          <PopoverTrigger asChild>
            <Button variant="outline">
              <CalendarDays aria-hidden />
              {day === today ? 'Hoy' : shortDay(day)}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="end">
            <Calendar
              mode="single"
              locale={es}
              required
              selected={calendarDay(day)}
              defaultMonth={calendarDay(day)}
              disabled={{ dayOfWeek: [0] }}
              onSelect={(picked) => {
                setDay(isoDate(picked))
                setPicking(false)
              }}
            />
          </PopoverContent>
        </Popover>
        <Button variant="outline" size="icon" aria-label="Día siguiente" onClick={() => setDay(nextOpenDay(day, 1))}>
          <ChevronRight />
        </Button>
        {canBook && (
          <Button
            disabled={
              specialists === undefined || specialists.length === 0 || (services === undefined && !servicesError)
            }
            onClick={() => openBooking(day < today ? today : day, '15:00')}
          >
            <Plus aria-hidden />
            Nueva cita
          </Button>
        )}
      </PageHeader>
      <AppointmentDetailDialog
        appointment={appointments?.find((item) => item.id === openId)}
        dayAppointments={appointments ?? []}
        specialists={specialists ?? []}
        today={today}
        timeNow={timeNow}
        canUpdate={can(me, 'appointments.update')}
        viewerIsSpecialist={mine}
        onClose={() => setOpenId(null)}
      />
      <NewAppointmentDialog
        open={booking !== null}
        date={booking?.date ?? day}
        today={today}
        timeNow={timeNow}
        time={booking?.time ?? '15:00'}
        services={services ?? []}
        specialists={specialists ?? []}
        viewerSpecialistId={mine ? me.id : undefined}
        onClose={() => setBooking(null)}
        onSubmit={(appointment, names) => book.mutate({ appointment, names })}
        errors={bookErrors}
        formError={bookFailed ? SAVE_FAILED_MESSAGE : undefined}
        isSubmitting={book.isPending}
      />

      {specialists !== undefined && columns.length === 0 ? (
        <Card className="py-10 text-center text-sm text-muted-foreground">
          {area === EVERY_AREA
            ? 'Todavía no hay especialistas. Marca a alguien como especialista en Usuarios para abrir su agenda.'
            : `Ninguna especialista atiende ${areaLabel(area).toLowerCase()}.`}
        </Card>
      ) : (
        <div
          className={
            columns.length === 1
              ? 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_240px] xl:grid-cols-[minmax(0,1fr)_260px]'
              : ''
          }
        >
          <Card className="gap-0 overflow-x-auto py-0">
            <div className="relative flex" style={{ minWidth: 200 * columns.length + 56 }}>
              <div className="w-14 shrink-0">
                <div className="h-16 border-b" />
                <div className="relative" style={{ height: gridHeight }}>
                  {hours.map((hour) => {
                    const nearNow = showsNow && Math.abs(minutesNow - hour * 60) < 15
                    return (
                      !nearNow && (
                        <span
                          key={hour}
                          className="absolute right-2 -translate-y-1/2 text-xs text-muted-foreground tabular-nums"
                          style={{ top: (hour - OPENS_AT_HOUR) * HOUR_HEIGHT + 8 }}
                        >
                          {`${hour}:00`}
                        </span>
                      )
                    )
                  })}
                </div>
              </div>
              {columns.map((column) => (
                <section key={column.id} aria-label={column.name} className="min-w-0 flex-1 border-l">
                  <div className="h-16 border-b px-3 py-3">
                    <p className="truncate text-sm font-semibold">{column.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{column.detail}</p>
                  </div>
                  <div className="relative" style={{ height: gridHeight }}>
                    {hours.map((hour) => (
                      <div
                        key={hour}
                        className="absolute inset-x-0 border-t first:border-t-0"
                        style={{ top: (hour - OPENS_AT_HOUR) * HOUR_HEIGHT }}
                      />
                    ))}
                    {column.appointments.map((appointment) => (
                      <AppointmentBlock
                        key={appointment.id}
                        appointment={appointment}
                        {...column.lanes.get(appointment.id)}
                        onOpen={() => setOpenId(appointment.id)}
                      />
                    ))}
                    {appointments !== undefined && column.appointments.length === 0 && (
                      <p className="absolute inset-x-3 top-24 rounded-md bg-card py-3 text-center text-sm text-muted-foreground">
                        {mine
                          ? 'No tienes citas este día. Las que te asigne la asistente aparecerán aquí.'
                          : 'Sin citas este día'}
                      </p>
                    )}
                  </div>
                </section>
              ))}
              {showsNow && (
                <div
                  className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                  style={{ top: HEADER_HEIGHT + offsetOf(timeNow) - 8 }}
                >
                  <span className="w-14 rounded-sm bg-primary text-center text-[11px] font-semibold text-primary-foreground">
                    {timeNow}
                  </span>
                  <span className="h-px flex-1 bg-primary" />
                </div>
              )}
            </div>
          </Card>
          {columns.length === 1 && appointments !== undefined && (
            <DaySidePanel
              appointments={shown}
              day={day}
              today={today}
              timeNow={timeNow}
              onBook={canBook ? (time) => openBooking(day, time) : undefined}
            />
          )}
        </div>
      )}
    </div>
  )
}
