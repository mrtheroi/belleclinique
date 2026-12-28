import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'

const sessionPhotoSchema = resourceSchema('session-photos', {
  session_id: z.string(),
  moment: z.enum(['before', 'after']),
  angle: z.enum(['front', 'left', 'right']),
  uploaded_by_name: z.string(),
  /** Expires 15 minutes after it is asked for. */
  url: z.string(),
})

export type SessionPhoto = { id: string } & z.infer<typeof sessionPhotoSchema>['attributes']
/** Where a photo goes. */
export type PhotoSlot = Pick<SessionPhoto, 'session_id' | 'moment' | 'angle'>

export function isIn(slot: PhotoSlot) {
  return (photo: SessionPhoto) =>
    photo.session_id === slot.session_id && photo.moment === slot.moment && photo.angle === slot.angle
}

const TEN_MINUTES = 10 * 60 * 1000

/** The photos of a patient; asked again before their links expire, and not sooner, so they are not downloaded twice. */
export function sessionPhotosQuery(clientId: string) {
  return queryOptions({
    queryKey: ['client', clientId, 'photos'],
    staleTime: TEN_MINUTES,
    refetchInterval: TEN_MINUTES,
    queryFn: async (): Promise<SessionPhoto[]> =>
      z
        .object({ data: z.array(sessionPhotoSchema) })
        .parse(await apiRequest(`/api/clients/${clientId}/photos`))
        .data.map(({ id, attributes }) => ({ id, ...attributes })),
  })
}

/** Saves a photo in its place, saying which one it takes the place of so nobody writes over another they did not see. */
export async function saveSessionPhoto(
  clientId: string,
  slot: PhotoSlot,
  image: string,
  replaces: string | null,
): Promise<SessionPhoto> {
  const body = await apiRequest(
    `/api/clients/${clientId}/sessions/${slot.session_id}/photos/${slot.moment}/${slot.angle}`,
    { method: 'PUT', body: requestDocument('session-photos', { image, replaces }) },
  )
  const { id, attributes } = z.object({ data: sessionPhotoSchema }).parse(body).data
  return { id, ...attributes }
}
