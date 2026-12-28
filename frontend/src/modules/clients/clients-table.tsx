import { TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { UserIdentity } from '@/components/user-identity'
import type { Appointment } from '@/modules/agenda/agenda-api'
import { AppointmentStatusBadge } from '@/modules/agenda/appointment-status-badge'
import { appointmentOfToday } from '@/modules/agenda/today-appointment'
import { type Client, formatPhone, formatShortDate } from './clients-api'

type ClientsTableProps = {
  clients: Client[]
  /** Allergies are clinical: only people who can see the clinical records see them. */
  showAllergies: boolean
  /** Only people who can see the agenda see today's appointment. */
  showToday: boolean
  /** The appointments of today; `undefined` until they load. */
  todayAppointments: Appointment[] | undefined
  onOpenClient: (client: Client) => void
}

export function ClientsTable({
  clients,
  showAllergies,
  showToday,
  todayAppointments,
  onOpenClient,
}: ClientsTableProps) {
  return (
    <Card className="py-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-6">Paciente</TableHead>
            <TableHead>Teléfono</TableHead>
            {showAllergies && <TableHead>Alergias</TableHead>}
            <TableHead>A cargo</TableHead>
            {showToday && <TableHead>Cita de hoy</TableHead>}
            <TableHead>Última visita</TableHead>
            <TableHead className="pr-6 text-right">Visitas</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {clients.map((client) => (
            <TableRow key={client.id}>
              <TableCell className="pl-6">
                <button
                  type="button"
                  className="block rounded-md [&_.truncate.font-medium]:text-primary hover:[&_.truncate.font-medium]:underline"
                  onClick={() => onOpenClient(client)}
                >
                  <UserIdentity name={client.name} detail={client.email ?? 'Sin correo'} />
                </button>
              </TableCell>
              <TableCell className="tabular-nums">{formatPhone(client.phone)}</TableCell>
              {showAllergies && (
                <TableCell>
                  {client.has_allergies === true ? (
                    <Badge variant="danger">
                      <TriangleAlert />
                      {client.allergies}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">
                      {client.has_allergies === false ? 'Ninguna' : 'Sin preguntar'}
                    </span>
                  )}
                </TableCell>
              )}
              <TableCell>
                {client.specialist?.name ?? <span className="text-muted-foreground">Sin asignar</span>}
              </TableCell>
              {showToday && (
                <TableCell>
                  {todayAppointments !== undefined && (
                    <TodayAppointment appointments={todayAppointments} client={client} />
                  )}
                </TableCell>
              )}
              <TableCell>
                {client.last_visit_on === null ? 'Primera visita' : formatShortDate(client.last_visit_on)}
              </TableCell>
              <TableCell className="pr-6 text-right tabular-nums">{client.visits_count}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}

function TodayAppointment({ appointments, client }: { appointments: Appointment[]; client: Client }) {
  const appointment = appointmentOfToday(appointments, client.id)
  return appointment === undefined ? (
    <span className="text-muted-foreground">Sin cita</span>
  ) : (
    <span className="flex items-center gap-2 tabular-nums">
      {appointment.starts_at}
      <AppointmentStatusBadge status={appointment.status} />
    </span>
  )
}
