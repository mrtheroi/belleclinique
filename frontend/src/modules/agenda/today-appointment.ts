import type { Appointment, AppointmentStatus } from './agenda-api'

/** Still ahead or under way: the patient has not been attended yet. */
const STILL_ON: readonly AppointmentStatus[] = ['pending', 'confirmed', 'waiting', 'in_progress']

/** The patient's appointment of today: the first one still on, or the first one when all are over. */
export function appointmentOfToday(appointments: Appointment[], clientId: string): Appointment | undefined {
  const theirs = appointments
    .filter((appointment) => appointment.client_id === clientId)
    .sort((one, other) => one.starts_at.localeCompare(other.starts_at))
  return theirs.find((appointment) => STILL_ON.includes(appointment.status)) ?? theirs[0]
}
