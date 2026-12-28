import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AppointmentStatusBadge } from '@/modules/agenda/appointment-status-badge'
import { formatShortDate } from './clients-api'
import { TreatmentSessionDialog } from './treatment-session-dialog'
import { type TreatmentSession, treatmentSessionsQuery } from './treatment-sessions-api'

type TreatmentSessionsTabProps = {
  clientId: string
  canRecord: boolean
  /** Changing what someone already captured takes one more permission than capturing it. */
  canCorrect: boolean
}

/** «L-2240, 24 U», only one of them, or that nothing with a lot was applied. */
function lotAndDose(session: TreatmentSession): string {
  return [session.lot, session.dose].filter((part) => part !== null).join(', ') || 'Sin producto con lote'
}

/** «Sesiones» of the patient's file: what was applied each time she was attended. */
export function TreatmentSessionsTab({ clientId, canRecord, canCorrect }: TreatmentSessionsTabProps) {
  const { data: sessions, isError, refetch, isFetching } = useQuery(treatmentSessionsQuery(clientId))
  const [open, setOpen] = useState<TreatmentSession | null>(null)

  if (sessions === undefined) {
    return isError ? (
      <Card role="alert" className="flex-row items-center justify-between gap-3 px-6 text-sm text-destructive">
        <span>No pudimos cargar las sesiones.</span>
        <Button size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>
          Reintentar
        </Button>
      </Card>
    ) : null
  }
  if (sessions.length === 0) {
    return (
      <Card className="px-6 py-10 text-center text-sm text-muted-foreground">Todavía no hay sesiones registradas.</Card>
    )
  }

  return (
    <Card className="py-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-6">Fecha</TableHead>
            <TableHead>Servicio</TableHead>
            <TableHead>Atendió</TableHead>
            <TableHead>Lote y dosis</TableHead>
            <TableHead>Nota</TableHead>
            {canRecord && (
              <TableHead className="pr-6">
                <span className="sr-only">Acciones</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sessions.map((session) => (
            <TableRow key={session.id}>
              <TableCell className="pl-6">
                <span className="flex items-center gap-2">
                  {formatShortDate(session.date)}
                  {session.status === 'in_progress' && <AppointmentStatusBadge status="in_progress" />}
                </span>
              </TableCell>
              <TableCell className="font-medium">{session.service_name}</TableCell>
              <TableCell>{session.specialist_name}</TableCell>
              <TableCell>
                {session.recorded ? lotAndDose(session) : <span className="text-muted-foreground">Sin registrar</span>}
              </TableCell>
              <TableCell className="min-w-56 whitespace-pre-line text-muted-foreground">{session.note}</TableCell>
              {canRecord && (
                <TableCell className="pr-6 text-right">
                  {(!session.recorded || canCorrect) && (
                    <Button size="sm" variant="outline" onClick={() => setOpen(session)}>
                      {session.recorded ? 'Editar' : 'Registrar'}
                    </Button>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {open !== null && <TreatmentSessionDialog clientId={clientId} session={open} onClose={() => setOpen(null)} />}
    </Card>
  )
}
