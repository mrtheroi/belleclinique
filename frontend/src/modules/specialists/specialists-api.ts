import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { resourceSchema } from '@/lib/json-api'
import { areaSchema } from './areas'

const specialistResourceSchema = resourceSchema('specialists', {
  name: z.string(),
  areas: z.array(areaSchema),
  room: z.string(),
})

const specialistsDocumentSchema = z.object({ data: z.array(specialistResourceSchema) })

/** Someone with access who attends patients; her id is her user's. */
export type Specialist = { id: string; name: string; areas: z.infer<typeof areaSchema>[]; room: string }

export const specialistsQuery = queryOptions({
  queryKey: ['specialists'],
  queryFn: async (): Promise<Specialist[]> => {
    const { data } = specialistsDocumentSchema.parse(await apiRequest('/api/specialists'))
    return data.map((specialist) => ({ id: specialist.id, ...specialist.attributes }))
  },
})
