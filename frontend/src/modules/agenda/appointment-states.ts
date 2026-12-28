import { CalendarX2, Check, CircleQuestionMark, Hourglass, type LucideIcon, Play, UserX } from 'lucide-react'
import type { AppointmentStatus } from './agenda-api'

type StateLook = {
  label: string
  variant: 'warning' | 'secondary' | 'lavender' | 'default' | 'success' | 'danger' | 'muted'
  icon: LucideIcon
}

/** How the design names and marks each state of an appointment. */
export const APPOINTMENT_STATES: Record<AppointmentStatus, StateLook> = {
  pending: { label: 'Por confirmar', variant: 'warning', icon: CircleQuestionMark },
  confirmed: { label: 'Confirmada', variant: 'secondary', icon: Check },
  waiting: { label: 'En espera', variant: 'lavender', icon: Hourglass },
  in_progress: { label: 'En curso', variant: 'default', icon: Play },
  finished: { label: 'Terminada', variant: 'success', icon: Check },
  no_show: { label: 'No asistió', variant: 'danger', icon: UserX },
  cancelled: { label: 'Cancelada', variant: 'muted', icon: CalendarX2 },
}

/** The button that moves an appointment along, as the design words it; none once it is over. */
export const NEXT_STEP: Partial<Record<AppointmentStatus, { status: AppointmentStatus; label: string }>> = {
  pending: { status: 'confirmed', label: 'Confirmar cita' },
  confirmed: { status: 'waiting', label: 'Registrar llegada' },
  waiting: { status: 'in_progress', label: 'Iniciar atención' },
  in_progress: { status: 'finished', label: 'Terminar cita' },
}

/** Who attends it can change only until the appointment starts. */
export const REASSIGNABLE: readonly AppointmentStatus[] = ['pending', 'confirmed', 'waiting']

/** «Marcar que no asistió» is offered only before she arrives. */
export const MAY_NOT_SHOW: readonly AppointmentStatus[] = ['pending', 'confirmed']

/** «Cancelar cita» is offered until the patient is attended, and never to a specialist. */
export const CANCELLABLE: readonly AppointmentStatus[] = ['pending', 'confirmed', 'waiting']

/** «Reagendar» is offered until the patient arrives, and never to a specialist. */
export const RESCHEDULABLE: readonly AppointmentStatus[] = ['pending', 'confirmed']
