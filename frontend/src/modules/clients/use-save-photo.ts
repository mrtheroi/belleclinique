import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNotify } from '@/components/notice/notice-context'
import { validationErrors } from '@/lib/validation-errors'
import { toJpeg } from './photo-file'
import { isIn, type PhotoSlot, saveSessionPhoto, sessionPhotosQuery } from './session-photos-api'

class UnreadablePhoto extends Error {}

/** Saves a chosen file in its place, and says what kept it from being saved. */
export function useSavePhoto(clientId: string, slot: PhotoSlot, replaces: string | null) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const { queryKey } = sessionPhotosQuery(clientId)
  const save = useMutation({
    // Without a connection it fails and says so, instead of waiting for it in silence.
    networkMode: 'always',
    mutationFn: async (file: File) => {
      const image = await toJpeg(file).catch(() => {
        throw new UnreadablePhoto()
      })
      return saveSessionPhoto(clientId, slot, image, replaces)
    },
    onSuccess: (saved) => {
      // Shown from the answer, in case the list cannot be asked again.
      queryClient.setQueryData(queryKey, (photos) => photos && [...photos.filter((photo) => !isIn(slot)(photo)), saved])
      notify('Foto guardada')
    },
    // Someone else may have changed it, or it may have been saved and only the answer lost.
    onError: (error) => {
      if (!(error instanceof UnreadablePhoto)) void queryClient.invalidateQueries({ queryKey })
    },
  })

  const reasons = Object.values(validationErrors(save.error))
  const failure =
    save.error === null
      ? undefined
      : save.error instanceof UnreadablePhoto
        ? 'No pudimos abrir la foto. Elige otra.'
        : reasons.length > 0
          ? reasons.join(' ')
          : 'No pudimos guardar la foto. Inténtalo de nuevo.'
  return { save, failure }
}
