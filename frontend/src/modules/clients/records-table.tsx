import { Link } from '@tanstack/react-router'
import { Check, CircleAlert, ClipboardPlus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { UserIdentity } from '@/components/user-identity'
import { AllergiesCell } from './allergies-cell'
import { type Client, formatShortDate } from './clients-api'

export function RecordsTable({ clients, canCapture }: { clients: Client[]; canCapture: boolean }) {
  return (
    <Card className="py-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-6">Paciente</TableHead>
            <TableHead>Historia clínica</TableHead>
            <TableHead>Alergias</TableHead>
            <TableHead>Consentimientos</TableHead>
            <TableHead>Última visita</TableHead>
            <TableHead className="pr-6 text-right">Visitas</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {clients.map((client) => (
            <TableRow key={client.id}>
              <TableCell className="pl-6">
                <Link
                  to="/pacientes/$clientId"
                  params={{ clientId: client.id }}
                  aria-label={client.name}
                  className="block w-fit rounded-md [&_.truncate.font-medium]:text-primary hover:[&_.truncate.font-medium]:underline"
                >
                  <UserIdentity name={client.name} />
                </Link>
              </TableCell>
              <TableCell>
                <HistoryProgress client={client} canCapture={canCapture} />
              </TableCell>
              <TableCell>
                <AllergiesCell client={client} />
              </TableCell>
              <TableCell>
                {/* Only the photographs one is always needed: the others are added with each procedure or product. */}
                {client.photos_consent_signed === true ? (
                  <Badge variant="success">
                    <Check />
                    Al día
                  </Badge>
                ) : (
                  <Badge variant="warning">
                    <CircleAlert />1 por firmar
                  </Badge>
                )}
              </TableCell>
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

/** Whether her history is complete, and the way to finish it for who can capture it. */
function HistoryProgress({ client, canCapture }: { client: Client; canCapture: boolean }) {
  if (client.clinical_history_status === 'complete') {
    return (
      <Badge variant="success">
        <Check />
        Completa
      </Badge>
    )
  }
  if (!canCapture) {
    return (
      <Badge variant="warning">
        <CircleAlert />
        Pendiente
      </Badge>
    )
  }
  const action = client.clinical_history_status === 'draft' ? 'Continuar' : 'Capturar'
  return (
    <Button asChild size="sm" variant="outline">
      <Link
        to="/pacientes/$clientId/historia"
        params={{ clientId: client.id }}
        aria-label={`${action} la historia clínica de ${client.name}`}
      >
        <ClipboardPlus />
        {action}
      </Link>
    </Button>
  )
}
