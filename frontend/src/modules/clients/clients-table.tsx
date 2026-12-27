import { TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { UserIdentity } from '@/components/user-identity'
import { type Client, formatPhone } from './clients-api'

type ClientsTableProps = {
  clients: Client[]
  /** Allergies are clinical: only people who can see the clinical records see them. */
  showAllergies: boolean
  onOpenClient: (client: Client) => void
}

export function ClientsTable({ clients, showAllergies, onOpenClient }: ClientsTableProps) {
  return (
    <Card className="py-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-6">Paciente</TableHead>
            <TableHead>Teléfono</TableHead>
            {showAllergies && <TableHead>Alergias</TableHead>}
            <TableHead>A cargo</TableHead>
            <TableHead>Cita de hoy</TableHead>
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
              {/* Appointments and visits come from the Agenda module, which does not exist yet: nobody has any. */}
              <TableCell className="text-muted-foreground">Sin cita</TableCell>
              <TableCell>Primera visita</TableCell>
              <TableCell className="pr-6 text-right tabular-nums">0</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}
