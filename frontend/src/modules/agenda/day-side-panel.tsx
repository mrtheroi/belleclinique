import { Card } from '@/components/ui/card'
import { type Appointment, calendarDay } from './agenda-api'
import { AppointmentStatusBadge } from './appointment-status-badge'
import { freeHours, lengthOf } from './day-grid'

function PanelCard({ title, children }: { title: string; children: React.ReactNode }) {
  const id = `panel-${title.toLowerCase().replace(/\s+/g, '-')}`
  return (
    <Card className="gap-3 px-5 py-4" role="region" aria-labelledby={id}>
      <h2 id={id} className="text-sm font-semibold">
        {title}
      </h2>
      {children}
    </Card>
  )
}

/** Beside a single column: who comes next today and the free hours left that day. */
export function DaySidePanel({
  appointments,
  day,
  today,
  timeNow,
}: {
  appointments: Appointment[]
  day: string
  today: string
  timeNow: string
}) {
  const next =
    appointments.find((item) => item.status === 'waiting') ??
    appointments.find((item) => item.status === 'confirmed' || item.status === 'pending')
  const closed = calendarDay(day).getDay() === 0
  const gaps = day < today || closed ? [] : freeHours(appointments, day === today ? timeNow : undefined)

  return (
    <aside className="space-y-4">
      {day === today && (
        <PanelCard title="Sigue">
          {next === undefined ? (
            <p className="text-sm text-muted-foreground">No quedan citas por hoy.</p>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-lg font-semibold tabular-nums">{next.starts_at}</span>
                <AppointmentStatusBadge status={next.status} />
              </div>
              <p className="text-sm font-medium">{next.client_name}</p>
              <p className="text-sm text-muted-foreground">{next.service_name}</p>
            </div>
          )}
        </PanelCard>
      )}
      <PanelCard title="Horas libres">
        {gaps.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {day < today
              ? 'Este día ya pasó.'
              : closed
                ? 'La clínica no abre los domingos.'
                : 'No quedan huecos este día.'}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {gaps.map((gap) => (
              <li key={gap.starts} className="flex items-center justify-between text-sm">
                <span className="tabular-nums">{`${gap.starts} a ${gap.ends}`}</span>
                <span className="text-muted-foreground">{lengthOf(gap.minutes)}</span>
              </li>
            ))}
          </ul>
        )}
      </PanelCard>
    </aside>
  )
}
