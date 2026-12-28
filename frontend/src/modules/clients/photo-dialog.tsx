import { Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { PhotoImage } from './photo-image'
import { PhotoInput } from './photo-input'
import type { SessionPhoto } from './session-photos-api'
import { useSavePhoto } from './use-save-photo'

type PhotoDialogProps = {
  clientId: string
  photo: SessionPhoto
  /** «Antes, Frente». */
  name: string
  /** «Relleno de labios, 6 oct 2026». */
  session: string
  canReplace: boolean
  onExpired: () => void
  onClose: () => void
}

/** A photo at full size. */
export function PhotoDialog({ clientId, photo, name, session, canReplace, onExpired, onClose }: PhotoDialogProps) {
  const { save, saving, failure } = useSavePhoto(clientId, photo, photo)

  return (
    // While it is being saved the dialog stays: closing it would hide whether it was.
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>{`${session}. La subió ${photo.uploaded_by_name}.`}</DialogDescription>
        </DialogHeader>
        <PhotoImage
          key={photo.id}
          photo={photo}
          name={name}
          className="max-h-[65svh] w-full rounded-md object-contain"
          onExpired={onExpired}
        />
        {failure !== undefined && (
          <p role="alert" className="text-sm text-destructive">
            {failure}
          </p>
        )}
        {canReplace && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Al reemplazarla, la foto actual se borra.</p>
            <span
              className={cn(
                buttonVariants({ variant: 'outline' }),
                'relative focus-within:ring-3 focus-within:ring-ring/50',
                saving && 'opacity-50',
              )}
            >
              {saving && <Loader2 aria-hidden="true" className="animate-spin" />}
              <span aria-hidden="true">{saving ? 'Guardando' : 'Reemplazar'}</span>
              <PhotoInput
                label="Reemplazar foto"
                disabled={saving}
                onChoose={(file) => save.mutate({ file, replaces: photo.id }, { onSuccess: onClose })}
              />
            </span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
