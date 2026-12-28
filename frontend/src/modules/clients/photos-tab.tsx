import { useQuery } from '@tanstack/react-query'
import { Camera, Loader2, TriangleAlert } from 'lucide-react'
import { useRef, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { formatShortDate } from './clients-api'
import { consentsQuery } from './consents-api'
import { PhotoDialog } from './photo-dialog'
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

type OpenedPhoto = { photo: SessionPhoto; name: string; session: string }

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
                      return photo === undefined ? (
                        <EmptySlot
                          key={angle}
                          clientId={clientId}
                          slot={slot}
                          name={name}
                          angleName={angleName}
                          canAdd={canAdd && consented}
                        />
                      ) : (
                        <Thumbnail
                          key={photo.id}
                          photo={photo}
                          name={name}
                          angleName={angleName}
                          onExpired={() => void photos.refetch()}
                          onOpen={() => setOpened({ photo, name, session: title })}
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
      {opened !== null && (
        <PhotoDialog clientId={clientId} {...opened} canReplace={canAdd && canReplace && consented} onClose={() => setOpened(null)} />
      )}
    </div>
  )
}

const FRAME = 'relative flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-md text-xs'

type EmptySlotProps = { clientId: string; slot: PhotoSlot; name: string; angleName: string; canAdd: boolean }

function EmptySlot({ clientId, slot, name, angleName, canAdd }: EmptySlotProps) {
  const { save, failure } = useSavePhoto(clientId, slot, null)
  return (
    <div>
      <div
        className={cn(
          FRAME,
          'border border-dashed border-input bg-muted text-muted-foreground',
          canAdd && 'focus-within:ring-3 focus-within:ring-ring/50 hover:border-primary',
        )}
      >
        {save.isPending ? (
          <Loader2 aria-label="Guardando" className="size-4 animate-spin" />
        ) : (
          <Camera aria-hidden="true" className="size-4" />
        )}
        <span>{angleName}</span>
        {canAdd && <PhotoInput label={`Agregar foto: ${name}`} disabled={save.isPending} onChoose={(file) => save.mutate(file)} />}
      </div>
      {failure !== undefined && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {failure}
        </p>
      )}
    </div>
  )
}

type ThumbnailProps = { photo: SessionPhoto; name: string; angleName: string; onExpired: () => void; onOpen: () => void }

function Thumbnail({ photo, name, angleName, onExpired, onOpen }: ThumbnailProps) {
  // Asked only once: if a new link does not open either, the link was not the problem.
  const askedAgain = useRef(false)
  return (
    <div>
      <button
        type="button"
        aria-label={`Ver foto: ${name}`}
        className={cn(FRAME, 'cursor-pointer bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50')}
        onClick={onOpen}
      >
        <img
          src={photo.url}
          alt={name}
          loading="lazy"
          className="size-full object-cover"
          onError={() => {
            if (askedAgain.current) return
            askedAgain.current = true
            onExpired()
          }}
        />
      </button>
      <p className="mt-1 text-center text-xs text-muted-foreground">{angleName}</p>
    </div>
  )
}
