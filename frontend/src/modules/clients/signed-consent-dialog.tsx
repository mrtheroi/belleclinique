import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatShortDate } from './clients-api'
import { ConsentText } from './consent-text'
import { type Consent, signedConsentQuery } from './consents-api'

type SignedConsentDialogProps = { clientId: string; consent: Consent; onClose: () => void }

/** A signed consent, as it was read and signed. */
export function SignedConsentDialog({ clientId, consent, onClose }: SignedConsentDialogProps) {
  const { data: signed, isError, refetch, isFetching } = useQuery(signedConsentQuery(clientId, consent.id))

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{consent.title}</DialogTitle>
          <DialogDescription>
            {`Firmado el ${formatShortDate(consent.signed_on)}. Lo registró ${consent.captured_by_name}.`}
          </DialogDescription>
        </DialogHeader>
        {signed !== undefined ? (
          <>
            <ConsentText text={signed.text} />
            <img
              src={signed.signature}
              alt="Firma del paciente"
              className="h-36 w-full rounded-md border border-border bg-muted object-contain"
            />
          </>
        ) : (
          isError && (
            <div role="alert" className="flex items-center justify-between gap-3 text-sm text-destructive">
              <span>No pudimos cargar el consentimiento.</span>
              <Button size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>
                Reintentar
              </Button>
            </div>
          )
        )}
      </DialogContent>
    </Dialog>
  )
}
