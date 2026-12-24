import { Link } from '@tanstack/react-router'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { UserIdentity } from '@/components/user-identity'
import { type Client, formatPhone } from './clients-api'

type ClientsTableProps = {
  clients: Client[]
}

export function ClientsTable({ clients }: ClientsTableProps) {
  return (
    <Card className="py-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-6">Cliente</TableHead>
            <TableHead>Teléfono</TableHead>
            <TableHead>Cita de hoy</TableHead>
            <TableHead>Última visita</TableHead>
            <TableHead className="pr-6 text-right">Visitas</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {clients.map((client) => (
            <TableRow key={client.id}>
              <TableCell className="pl-6">
                <Link to="/clientes/$clientId" params={{ clientId: client.id }} className="block hover:underline">
                  <UserIdentity name={client.name} detail={client.email} />
                </Link>
              </TableCell>
              <TableCell className="tabular-nums">{formatPhone(client.phone)}</TableCell>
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
