import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'
import { areaSchema } from '@/modules/specialists/areas'

export const APPOINTMENT_STATUSES = [
  'pending',
  'confirmed',
  'waiting',
  'in_progress',
  'finished',
  'no_show',
  'cancelled',
] as const
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number]

const appointmentResourceSchema = resourceSchema('appointments', {
  date: z.string(),
  starts_at: z.string(),
  ends_at: z.string(),
  duration_minutes: z.number(),
  price: z.number(),
  status: z.enum(APPOINTMENT_STATUSES),
  client_id: z.string(),
  client_name: z.string(),
  service_id: z.string(),
  service_name: z.string(),
  area: areaSchema,
  specialist_id: z.string(),
  /** Whether the reader may open the patient's file: the server's own rule, a specialist's temporary access included. */
  can_view_client: z.boolean(),
  specialist_name: z.string(),
  room: z.string().nullable(),
})

const appointmentsDocumentSchema = z.object({ data: z.array(appointmentResourceSchema) })

export type Appointment = { id: string } & z.infer<typeof appointmentResourceSchema>['attributes']

/** The appointments of one day («2026-12-22»), in order. */
export function appointmentsQuery(date: string) {
  return queryOptions({
    queryKey: ['appointments', date],
    queryFn: async (): Promise<Appointment[]> => {
      const { data } = appointmentsDocumentSchema.parse(await apiRequest(`/api/appointments?date=${date}`))
      return data.map((appointment) => ({ id: appointment.id, ...appointment.attributes }))
    },
  })
}

/** The clinic's clock, as the backend's `CLINIC_TIMEZONE` keeps appointments: the agenda's day and time now. */
export const CLINIC_TIME_ZONE = 'America/Mexico_City'

const clinicParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: CLINIC_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** The day («2026-12-22») and the time («12:20») at the clinic at this instant. */
export function clinicClock(instant: Date): { date: string; time: string } {
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    clinicParts.formatToParts(instant).find((item) => item.type === type)?.value ?? ''
  return { date: `${part('year')}-${part('month')}-${part('day')}`, time: `${part('hour')}:${part('minute')}` }
}

/** What «Nueva cita» sends; the server copies the service's duration and price. */
export type NewAppointment = {
  client_id: string | null
  service_id: string | null
  specialist_id: string | null
  date: string
  time: string
}

export async function bookAppointment(appointment: NewAppointment): Promise<void> {
  await apiRequest('/api/appointments', { method: 'POST', body: requestDocument('appointments', appointment) })
}

/** Moves it to another state, or gives it to another specialist; never both at once. */
export async function updateAppointment(
  id: string,
  changes: { status: AppointmentStatus } | { specialist_id: string },
): Promise<void> {
  await apiRequest(`/api/appointments/${id}`, { method: 'PATCH', body: requestDocument('appointments', changes, id) })
}

export type Reschedule = { date: string; time: string; specialist_id: string }

/** Moves it to another day, time and specialist; it keeps its service, duration and price. */
export async function rescheduleAppointment(id: string, changes: Reschedule): Promise<void> {
  await apiRequest(`/api/appointments/${id}/reschedule`, {
    method: 'POST',
    body: requestDocument('appointments', changes, id),
  })
}

/** «2026-12-22» for a day of the local calendar. */
export function isoDate(day: Date): string {
  const month = String(day.getMonth() + 1).padStart(2, '0')
  return `${day.getFullYear()}-${month}-${String(day.getDate()).padStart(2, '0')}`
}

/** The day («2026-12-22») as a date of the local calendar, at noon so no time zone moves it. */
export function calendarDay(date: string): Date {
  return new Date(`${date}T12:00:00`)
}

/** «Martes 22 de diciembre», as the design titles the agenda. */
export function dayTitle(date: string): string {
  const day = calendarDay(date)
  const weekday = day.toLocaleDateString('es-MX', { weekday: 'long' })
  const month = day.toLocaleDateString('es-MX', { month: 'long' })
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day.getDate()} de ${month}`
}

/** «28 dic», on the date button when the agenda is not on today. */
export function shortDay(date: string): string {
  return calendarDay(date).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace('.', '')
}

/** The next (or, with -1, the previous) day the clinic opens: it is closed on Sundays. */
export function nextOpenDay(date: string, step: 1 | -1): string {
  const day = calendarDay(date)
  do {
    day.setDate(day.getDate() + step)
  } while (day.getDay() === 0)
  return isoDate(day)
}

/** Minutes since midnight of «09:30». */
export function minutesOf(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * 60 + minutes
}
