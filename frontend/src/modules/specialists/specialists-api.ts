import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'
import { formatShortDate } from '@/modules/clients/clients-api'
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

const specialistChangeResourceSchema = resourceSchema('specialist-changes', {
  from_name: z.string().nullable(),
  to_name: z.string().nullable(),
  moved_by_name: z.string().nullable(),
  moved_at: z.string(),
})

/** One move of a patient: from whom, to whom (null is nobody), who made it and when. */
export type SpecialistChange = { id: string } & z.infer<typeof specialistChangeResourceSchema>['attributes']

/** Every move of the patient, the latest first. Kept under the patient so a move refreshes it. */
export function specialistChangesQuery(clientId: string) {
  return queryOptions({
    queryKey: ['client', clientId, 'specialist-changes'],
    queryFn: async (): Promise<SpecialistChange[]> => {
      const { data } = z
        .object({ data: z.array(specialistChangeResourceSchema) })
        .parse(await apiRequest(`/api/clients/${clientId}/specialist-changes`))
      return data.map((change) => ({ id: change.id, ...change.attributes }))
    },
  })
}

/** The day of the move in the browser's time zone, as «27 dic 2026». */
export function movedOn(movedAt: string): string {
  const moment = new Date(movedAt)
  const day = [moment.getFullYear(), moment.getMonth() + 1, moment.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')
  return formatShortDate(day)
}
