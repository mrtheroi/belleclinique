import { useQuery } from '@tanstack/react-query'
import { Camera, Loader2, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { formatShortDate } from './clients-api'
import { consentsQuery } from './consents-api'
import { PhotoDialog } from './photo-dialog'
import { PhotoImage } from './photo-image'
import { PhotoInput } from './photo-input'
import { isIn, type PhotoSlot, type SessionPhoto, sessionPhotosQuery } from './session-photos-api'
import { treatmentSessionsQuery } from './treatment-sessions-api'
import { useSavePhoto } from './use-save-photo'

const MOMENTS = [
  ['before', 'Antes'],
  ['after', 'Después'],
] as const
const ANGLES = [
  ['front', 'Frente'],
  ['left', 'Perfil izq.'],
  ['right', 'Perfil der.'],
] as const

type PhotosTabProps = {
  clientId: string
  canAdd: boolean
  /** Replacing a photo takes one more permission than adding it. */
  canReplace: boolean
}

type OpenedPhoto = { slot: PhotoSlot; name: string; session: string }

/** «Fotos» of the patient's file: before and after each session, from the same angles. */
export function PhotosTab({ clientId, canAdd, canReplace }: PhotosTabProps) {
  const sessions = useQuery(treatmentSessionsQuery(clientId))
  const photos = useQuery(sessionPhotosQuery(clientId))
  const consents = useQuery(consentsQuery(clientId))
  const [opened, setOpened] = useState<OpenedPhoto | null>(null)
  const requests = [sessions, photos, consents]

  if (sessions.data === undefined || photos.data === undefined || consents.data === undefined) {
    return requests.some(({ data, isError }) => data === undefined && isError) ? (
      <Card role="alert" className="flex-row items-center justify-between gap-3 px-6 text-sm text-destructive">
        <span>No pudimos cargar las fotos.</span>
        <Button
          size="sm"
          variant="outline"
          disabled={requests.some(({ isFetching }) => isFetching)}
          onClick={() => requests.forEach(({ data, refetch }) => data === undefined && void refetch())}
        >
          Reintentar
        </Button>
      </Card>
    ) : null
  }
  if (sessions.data.length === 0) {
    return <Card className="px-6 py-10 text-center text-sm text-muted-foreground">Todavía no hay fotos.</Card>
  }

  // Read from the list, so it is the photo there is now and not the one there was when it was opened.
  const openedPhoto = opened === null ? undefined : photos.data.find(isIn(opened.slot))
  const askNewLinks = () => void photos.refetch()
  const consented = consents.data.some(({ kind }) => kind === 'photos')
  return (
    <div className="grid gap-6">
      {!consented && (
        <Alert className="border-warning bg-warning-soft text-warning">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>Falta el consentimiento de fotografías</AlertTitle>
          <AlertDescription className="text-warning">
            El paciente debe firmarlo en «Consentimientos» antes de agregar fotos.
          </AlertDescription>
        </Alert>
      )}
      {sessions.data.map((session) => {
        const title = `${session.service_name}, ${formatShortDate(session.date)}`
        return (
          <Card key={session.id} role="region" aria-labelledby={`photos-${session.id}`}>
            <CardHeader>
              <CardTitle id={`photos-${session.id}`}>{title}</CardTitle>
              <CardDescription>Mismo ángulo y misma luz antes y después, para poder comparar.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2">
              {MOMENTS.map(([moment, momentName]) => (
                <div key={moment} role="group" aria-label={momentName}>
                  <div className="mb-2 text-sm font-medium">{momentName}</div>
                  <div className="grid grid-cols-3 gap-3">
                    {ANGLES.map(([angle, angleName]) => {
                      const slot = { session_id: session.id, moment, angle }
                      const photo = photos.data.find(isIn(slot))
                      const name = `${momentName}, ${angleName}`
                      return (
                        <Slot
                          key={angle}
                          clientId={clientId}
                          slot={slot}
                          photo={photo}
                          name={name}
                          angleName={angleName}
                          canAdd={canAdd && consented}
                          onOpen={() => setOpened({ slot, name, session: title })}
                          onExpired={askNewLinks}
                        />
                      )
                    })}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )
      })}
      {opened !== null && openedPhoto !== undefined && (
        <PhotoDialog
          clientId={clientId}
          photo={openedPhoto}
          name={opened.name}
          session={opened.session}
          canReplace={canAdd && canReplace && consented}
          onExpired={askNewLinks}
          onClose={() => setOpened(null)}
        />
      )}
    </div>
  )
}

const FRAME = 'relative flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-md text-xs'

type SlotProps = {
  clientId: string
  slot: PhotoSlot
  photo: SessionPhoto | undefined
  name: string
  angleName: string
  canAdd: boolean
  onOpen: () => void
  onExpired: () => void
}

/** The place of a photo, with it or waiting for it; what kept one from being saved stays in both cases. */
function Slot({ clientId, slot, photo, name, angleName, canAdd, onOpen, onExpired }: SlotProps) {
  const { save, saving, failure, refused } = useSavePhoto(clientId, slot)
  return (
    <div>
      {photo === undefined ? (
        <div
          className={cn(
            FRAME,
            'border border-dashed border-input bg-muted text-muted-foreground',
            canAdd && 'focus-within:ring-3 focus-within:ring-ring/50 hover:border-primary',
          )}
        >
          {saving ? (
            <Loader2 aria-label="Guardando" className="size-4 animate-spin" />
          ) : (
            <Camera aria-hidden="true" className="size-4" />
          )}
          <span>{angleName}</span>
          {canAdd && (
            <PhotoInput
              label={`Agregar foto: ${name}`}
              disabled={saving}
              onChoose={(file) => save.mutate({ file, replaces: null })}
            />
          )}
        </div>
      ) : (
        <>
          <button
            type="button"
            aria-label={`Ver foto: ${name}`}
            className={cn(FRAME, 'cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-ring/50')}
            onClick={() => {
              save.reset()
              onOpen()
            }}
          >
            <PhotoImage key={photo.id} photo={photo} name={name} className="size-full object-cover" onExpired={onExpired} />
          </button>
          <p className="mt-1 text-center text-xs text-muted-foreground">{angleName}</p>
        </>
      )}
      {/* With a photo in its place, only a refusal still says something: that it is someone else's. */}
      {failure !== undefined && (photo === undefined || refused) && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {failure}
        </p>
      )}
    </div>
  )
}
