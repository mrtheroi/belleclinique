import { Check, CircleQuestionMark, Hourglass, type LucideIcon, Play, UserX } from 'lucide-react'
import type { AppointmentStatus } from './agenda-api'

type StateLook = {
  label: string
  variant: 'warning' | 'secondary' | 'lavender' | 'default' | 'success' | 'danger'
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
}
