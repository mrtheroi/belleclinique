import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { validationErrors } from '@/lib/validation-errors'
import { toJpeg } from './photo-file'
import { isIn, type PhotoSlot, type SessionPhoto, saveSessionPhoto, sessionPhotosQuery } from './session-photos-api'

class UnreadablePhoto extends Error {}

function reasonOf(error: Error): string {
  if (error instanceof UnreadablePhoto) return 'No pudimos abrir la foto. Elige otra.'
  return Object.values(validationErrors(error)).join(' ') || 'No pudimos guardar la foto. Inténtalo de nuevo.'
}

/** Saves a chosen file in its place, where there may be a photo already, and says what kept it from being saved. */
export function useSavePhoto(clientId: string, slot: PhotoSlot, current: SessionPhoto | undefined) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const { queryKey } = sessionPhotosQuery(clientId)
  const mutationKey = ['save-photo', clientId, slot.session_id, slot.moment, slot.angle]
  const onScreen = useRef(false)
  useEffect(() => {
    onScreen.current = true
    return () => {
      onScreen.current = false
    }
  }, [])

  const save = useMutation({
    mutationKey,
    // Without a connection it fails and says so, instead of waiting for it in silence.
    networkMode: 'always',
    mutationFn: async ({ file, replaces }: { file: File; replaces: string | null }) => {
      const image = await toJpeg(file).catch(() => {
        throw new UnreadablePhoto()
      })
      return saveSessionPhoto(clientId, slot, image, replaces)
    },
    onSuccess: async (saved) => {
      // A list asked for before saving would arrive without this photo.
      await queryClient.cancelQueries({ queryKey })
      // Shown from the answer, in case the list cannot be asked again.
      queryClient.setQueryData(queryKey, (photos) => photos && [...photos.filter((photo) => !isIn(slot)(photo)), saved])
      notify('Foto guardada')
    },
    onError: (error) => {
      // Nobody would read it in its place after leaving the tab.
      if (!onScreen.current) notify(reasonOf(error), 'error')
      // Someone else may have changed it, or it may have been saved and only the answer lost. Not asked again when it
      // is saved: every list brings new links, and with them every photo would be downloaded again.
      void queryClient.invalidateQueries({ queryKey })
    },
  })
  // Also the one still under way from before leaving the tab and coming back.
  const saving = useIsMutating({ mutationKey }) > 0

  // With another photo in its place only a refusal still says something: otherwise it was saved and the answer lost.
  const refused = Object.keys(validationErrors(save.error)).length > 0
  const stands = refused || save.variables?.replaces === (current?.id ?? null)
  return { save, saving, failure: save.error !== null && stands ? reasonOf(save.error) : undefined }
}
