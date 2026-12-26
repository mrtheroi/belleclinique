import { Link } from '@tanstack/react-router'
import { ClipboardPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ClinicalHistory } from './clinical-history-api'
import { HistorySummary } from './clinical-history-summary'
import type { Client } from './clients-api'

type ClientHistoryCardProps = {
  client: Client
  /** Null while nobody has started it. */
  history: ClinicalHistory | null
  canCapture: boolean
  canUpdate: boolean
}

/** «Historia clínica» on the file: how far the capture went, a way to it, and the summary. */
export function ClientHistoryCard({ client, history, canCapture, canUpdate }: ClientHistoryCardProps) {
  const captured = history?.status === 'complete'
  const status = captured
    ? `Capturada por ${history.captured_by ?? ''}`.trim()
    : history !== null
      ? 'Captura en pausa'
      : 'Todavía no se captura'

  return (
    <Card role="region" aria-labelledby="client-history">
      <CardHeader>
        <CardTitle id="client-history">Historia clínica</CardTitle>
        <CardDescription>{status}</CardDescription>
        {(captured ? canUpdate : canCapture) && (
          <CardAction>
            <Button asChild size="sm" variant={captured ? 'outline' : 'default'}>
              <Link to="/pacientes/$clientId/historia" params={{ clientId: client.id }}>
                <ClipboardPlus />
                {captured ? 'Actualizar' : history !== null ? 'Continuar' : 'Capturar'}
              </Link>
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {history !== null ? (
          <HistorySummary answers={history.answers} sex={client.sex} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Captúrala antes de su primera atención. Son las secciones del formato en papel y puedes guardar y seguir
            después.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
