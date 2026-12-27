import { cn } from '@/lib/utils'
import type { Area } from '@/modules/specialists/areas'
import type { Appointment } from './agenda-api'
import { APPOINTMENT_STATES } from './appointment-states'
import { HOUR_HEIGHT, offsetOf } from './day-grid'

const AREA_LOOK: Record<Area, string> = {
  facial: 'bg-secondary text-secondary-foreground border-chart-1',
  injectable: 'bg-accent text-accent-foreground border-chart-2',
  body: 'bg-sand text-sand-foreground border-chart-3',
}

/** One appointment on a column of the day, placed by its time and coloured by its area. */
export function AppointmentBlock({
  appointment,
  lane = 0,
  lanes = 1,
}: {
  appointment: Appointment
  /** Its place among the appointments it overlaps, side by side. */
  lane?: number
  lanes?: number
}) {
  const state = APPOINTMENT_STATES[appointment.status]
  const Icon = state.icon
  const top = offsetOf(appointment.starts_at) + 2
  const height = (appointment.duration_minutes / 60) * HOUR_HEIGHT - 4
  const short = appointment.duration_minutes <= 30

  return (
    <div
      className="absolute z-10 px-1.5"
      style={{ top, height, left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` }}
    >
      <button
        type="button"
        aria-label={`${appointment.starts_at}, ${appointment.client_name}, ${appointment.service_name}, ${state.label}`}
        className={cn(
          'flex size-full flex-col overflow-hidden rounded-md border px-2.5 text-left text-xs leading-4 transition-shadow hover:shadow-md',
          AREA_LOOK[appointment.area],
          short && 'justify-center',
          appointment.status === 'no_show' && 'border-dashed line-through',
        )}
      >
        <span className="flex w-full items-center gap-1">
          <span className="truncate font-semibold">{appointment.client_name}</span>
          <Icon aria-hidden className="ml-auto size-3.5 shrink-0" />
        </span>
        {appointment.duration_minutes > 30 && <span className="truncate">{appointment.service_name}</span>}
        {appointment.duration_minutes >= 60 && (
          <span className="truncate">{`${appointment.starts_at}, ${appointment.duration_minutes} min`}</span>
        )}
      </button>
    </div>
  )
}
