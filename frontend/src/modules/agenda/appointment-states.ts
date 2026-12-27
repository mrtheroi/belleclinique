import { CircleCheck, CircleCheckBig, CircleDashed, CircleDot, CircleX, Hourglass, type LucideIcon } from 'lucide-react'
import type { AppointmentStatus } from './agenda-api'

type StateLook = {
  label: string
  icon: LucideIcon
}

/** How the design names and marks each state of an appointment. */
export const APPOINTMENT_STATES: Record<AppointmentStatus, StateLook> = {
  pending: { label: 'Por confirmar', icon: CircleDashed },
  confirmed: { label: 'Confirmada', icon: CircleCheck },
  waiting: { label: 'En espera', icon: Hourglass },
  in_progress: { label: 'En curso', icon: CircleDot },
  finished: { label: 'Terminada', icon: CircleCheckBig },
  no_show: { label: 'No asistió', icon: CircleX },
}
