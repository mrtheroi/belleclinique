import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'
import { areaSchema } from './areas'

const specialistResourceSchema = resourceSchema('specialists', {
  name: z.string(),
  areas: z.array(areaSchema),
  room: z.string(),
  patients: z.number(),
})

const specialistsDocumentSchema = z.object({ data: z.array(specialistResourceSchema) })

/** Someone with access who attends patients; her id is her user's. */
export type Specialist = {
  id: string
  name: string
  areas: z.infer<typeof areaSchema>[]
  room: string
  /** How many patients she has in her charge. */
  patients: number
}

export const specialistsQuery = queryOptions({
  queryKey: ['specialists'],
  queryFn: async (): Promise<Specialist[]> => {
    const { data } = specialistsDocumentSchema.parse(await apiRequest('/api/specialists'))
    return data.map((specialist) => ({ id: specialist.id, ...specialist.attributes }))
  },
})

/** Puts the patient in the charge of this specialist, or of nobody with `null`; the server logs the change. */
export async function moveClient(clientId: string, specialistId: string | null): Promise<void> {
  await apiRequest(`/api/clients/${clientId}/specialist-changes`, {
    method: 'POST',
    body: requestDocument('specialist-changes', { specialist_id: specialistId }),
  })
}
