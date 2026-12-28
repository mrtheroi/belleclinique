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
  onOpen,
}: {
  appointment: Appointment
  /** Its place among the appointments it overlaps, side by side. */
  lane?: number
  lanes?: number
  onOpen?: (() => void) | undefined
}) {
  const state = APPOINTMENT_STATES[appointment.status]
  const Icon = state.icon
  // A quarter of an hour is 16.5 px: its card keeps a thinner gap and a smaller line so the name still fits.
  const quarter = appointment.duration_minutes <= 15
  const gap = quarter ? 1 : 2
  const top = offsetOf(appointment.starts_at) + gap
  const height = (appointment.duration_minutes / 60) * HOUR_HEIGHT - gap * 2
  const short = appointment.duration_minutes <= 30

  return (
    <div
      className="absolute z-10 px-1.5"
      style={{ top, height, left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` }}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${appointment.starts_at}, ${appointment.client_name}, ${appointment.service_name}, ${state.label}`}
        className={cn(
          'flex size-full items-center gap-1.5 overflow-hidden rounded-md border px-2.5 text-left text-xs leading-4 transition-shadow hover:shadow-md',
          AREA_LOOK[appointment.area],
          quarter && 'text-[10px] leading-3',
          appointment.status === 'no_show' && 'border-dashed line-through',
        )}
      >
        <span className={cn('flex min-w-0 flex-1 flex-col self-stretch', short ? 'justify-center' : 'py-1.5')}>
          <span className="truncate font-semibold">{appointment.client_name}</span>
          {appointment.duration_minutes > 30 && <span className="truncate">{appointment.service_name}</span>}
          {appointment.duration_minutes >= 60 && (
            <span className="truncate">{`${appointment.starts_at}, ${appointment.duration_minutes} min`}</span>
          )}
        </span>
        {/* Centred from top to bottom of the whole card, as the user asked. */}
        <Icon aria-hidden className={cn('shrink-0', quarter ? 'size-3' : 'size-3.5')} />
      </button>
    </div>
  )
}
