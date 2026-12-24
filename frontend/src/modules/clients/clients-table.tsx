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
            <TableHead className="pl-4">Cliente</TableHead>
            <TableHead>Teléfono</TableHead>
            <TableHead>Edad</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {clients.map((client) => (
            <TableRow key={client.id}>
              <TableCell className="pl-4">
                <Link to="/clientes/$clientId" params={{ clientId: client.id }} className="block hover:underline">
                  <UserIdentity name={client.name} detail={client.email} />
                </Link>
              </TableCell>
              <TableCell className="tabular-nums">{formatPhone(client.phone)}</TableCell>
              <TableCell className="tabular-nums">{client.age} años</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}
