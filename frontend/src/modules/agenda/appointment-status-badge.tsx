import { Badge } from '@/components/ui/badge'
import type { AppointmentStatus } from './agenda-api'
import { APPOINTMENT_STATES } from './appointment-states'

/** The state of an appointment as the design marks it: an icon and its word. */
export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const state = APPOINTMENT_STATES[status]
  const Icon = state.icon
  return (
    <Badge variant={state.variant}>
      <Icon aria-hidden />
      {state.label}
    </Badge>
  )
}
