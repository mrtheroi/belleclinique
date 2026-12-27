import { CircleCheck, CircleCheckBig, CircleDashed, CircleDot, CircleX, Hourglass, type LucideIcon } from 'lucide-react'
import type { AppointmentStatus } from './agenda-api'

type StateLook = {
  label: string
  variant: 'warning' | 'secondary' | 'lavender' | 'default' | 'success' | 'danger'
  icon: LucideIcon
}

/** How the design names and marks each state of an appointment. */
export const APPOINTMENT_STATES: Record<AppointmentStatus, StateLook> = {
  pending: { label: 'Por confirmar', variant: 'warning', icon: CircleDashed },
  confirmed: { label: 'Confirmada', variant: 'secondary', icon: CircleCheck },
  waiting: { label: 'En espera', variant: 'lavender', icon: Hourglass },
  in_progress: { label: 'En curso', variant: 'default', icon: CircleDot },
  finished: { label: 'Terminada', variant: 'success', icon: CircleCheckBig },
  no_show: { label: 'No asistió', variant: 'danger', icon: CircleX },
}
