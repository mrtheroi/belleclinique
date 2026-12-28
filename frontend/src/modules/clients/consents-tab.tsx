import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatShortDate } from './clients-api'
import { type Consent, consentsQuery } from './consents-api'
import { SignConsentDialog } from './sign-consent-dialog'
import { SignedConsentDialog } from './signed-consent-dialog'

/** «Consentimientos» of the patient's file: what she has signed, and the photographs one until she does. */
export function ConsentsTab({ clientId, canSign }: { clientId: string; canSign: boolean }) {
  const { data: consents, isError, refetch, isFetching } = useQuery(consentsQuery(clientId))
  const [opened, setOpened] = useState<Consent | null>(null)
  const [signing, setSigning] = useState<'any' | 'photos' | null>(null)

  if (consents === undefined) {
    return isError ? (
      <Card role="alert" className="flex-row items-center justify-between gap-3 px-6 text-sm text-destructive">
        <span>No pudimos cargar los consentimientos.</span>
        <Button size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>
          Reintentar
        </Button>
      </Card>
    ) : null
  }

  return (
    <div className="grid gap-4">
      {canSign && (
        <Button className="justify-self-end" onClick={() => setSigning('any')}>
          <Plus />
          Nuevo consentimiento
        </Button>
      )}
      <Card className="py-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Consentimiento</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Fecha de firma</TableHead>
              <TableHead className="pr-6">
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!consents.some(({ kind }) => kind === 'photos') && (
              <TableRow>
                <TableCell className="pl-6 font-medium">Toma y uso de fotografías</TableCell>
                <TableCell>
                  <Badge variant="warning">Por firmar</Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">Pendiente</TableCell>
                <TableCell className="pr-6 text-right">
                  {canSign && (
                    <Button size="sm" variant="outline" onClick={() => setSigning('photos')}>
                      Registrar firma
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )}
            {consents.map((consent) => (
              <TableRow key={consent.id}>
                <TableCell className="pl-6 font-medium">{consent.title}</TableCell>
                <TableCell>
                  <Badge variant="success">Firmado</Badge>
                </TableCell>
                <TableCell>{formatShortDate(consent.signed_on)}</TableCell>
                <TableCell className="pr-6 text-right">
                  <Button size="sm" variant="outline" onClick={() => setOpened(consent)}>
                    Ver
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {opened !== null && (
        <SignedConsentDialog clientId={clientId} consent={opened} onClose={() => setOpened(null)} />
      )}
      {signing !== null && (
        <SignConsentDialog
          clientId={clientId}
          kind={signing === 'photos' ? 'photos' : undefined}
          onClose={() => setSigning(null)}
        />
      )}
    </div>
  )
}
