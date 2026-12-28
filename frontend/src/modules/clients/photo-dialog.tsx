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
  onClose: () => void
}

/** A photo at full size. */
export function PhotoDialog({ clientId, photo, name, session, canReplace, onClose }: PhotoDialogProps) {
  const { save, failure } = useSavePhoto(clientId, photo, photo.id)

  return (
    // While it is being saved the dialog stays: closing it would hide whether it was.
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>{`${session}. La subió ${photo.uploaded_by_name}.`}</DialogDescription>
        </DialogHeader>
        <img src={photo.url} alt={name} className="max-h-[65svh] w-full rounded-md bg-muted object-contain" />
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
                save.isPending && 'opacity-50',
              )}
            >
              {save.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}
              <span aria-hidden="true">{save.isPending ? 'Guardando' : 'Reemplazar'}</span>
              <PhotoInput
                label="Reemplazar foto"
                disabled={save.isPending}
                onChoose={(file) => save.mutate(file, { onSuccess: onClose })}
              />
            </span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
