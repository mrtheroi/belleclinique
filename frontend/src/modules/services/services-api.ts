import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'
import { areaSchema } from '@/modules/specialists/areas'

const serviceResourceSchema = resourceSchema('services', {
  name: z.string(),
  area: areaSchema,
  duration_minutes: z.number(),
  price: z.number(),
  is_active: z.boolean(),
})

/** Something the clinic offers: how long it takes and what it costs, in pesos. */
export type Service = { id: string } & z.infer<typeof serviceResourceSchema>['attributes']

export const servicesQuery = queryOptions({
  queryKey: ['services'],
  queryFn: async (): Promise<Service[]> => {
    const { data } = z.object({ data: z.array(serviceResourceSchema) }).parse(await apiRequest('/api/services'))
    return data.map((service) => ({ id: service.id, ...service.attributes }))
  },
})

/** What the dialog sends; a field left empty goes as `null`, so the server says what is missing. */
export type ServiceFields = {
  name: string
  area: Service['area'] | null
  duration_minutes: number | null
  price: number | null
}

export async function addService(fields: ServiceFields): Promise<Service> {
  const { data } = z
    .object({ data: serviceResourceSchema })
    .parse(await apiRequest('/api/services', { method: 'POST', body: requestDocument('services', fields) }))
  return { id: data.id, ...data.attributes }
}

/** Changes only what is sent, such as `{ is_active: false }` to stop offering it. */
export async function updateService(
  id: string,
  changes: Partial<Omit<Service, 'id'>> | ServiceFields,
): Promise<Service> {
  const { data } = z
    .object({ data: serviceResourceSchema })
    .parse(await apiRequest(`/api/services/${id}`, { method: 'PATCH', body: requestDocument('services', changes, id) }))
  return { id: data.id, ...data.attributes }
}

/** «$950», or «$1,250.50» when there are cents. */
export function formatPrice(price: number): string {
  const cents = Number.isInteger(price) ? 0 : 2
  return `$${price.toLocaleString('en-US', { minimumFractionDigits: cents, maximumFractionDigits: cents })}`
}
