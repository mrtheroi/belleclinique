import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'

const treatmentSessionSchema = resourceSchema('treatment-sessions', {
  date: z.string(),
  status: z.enum(['in_progress', 'finished']),
  service_name: z.string(),
  specialist_name: z.string(),
  /** Whether someone captured what was applied. */
  recorded: z.boolean(),
  /** Goes up with every save; sent back so nobody writes over what someone else saved meanwhile. */
  revision: z.number(),
  lot: z.string().nullable(),
  dose: z.string().nullable(),
  note: z.string().nullable(),
})

export type TreatmentSession = { id: string } & z.infer<typeof treatmentSessionSchema>['attributes']

function toTreatmentSession({ id, attributes }: z.infer<typeof treatmentSessionSchema>): TreatmentSession {
  return { id, ...attributes }
}

export type TreatmentRecord = { lot: string; dose: string; note: string }

/** The sessions of a patient, newest first: her appointments under way or finished. */
export function treatmentSessionsQuery(clientId: string) {
  return queryOptions({
    queryKey: ['client', clientId, 'sessions'],
    queryFn: async (): Promise<TreatmentSession[]> =>
      z
        .object({ data: z.array(treatmentSessionSchema) })
        .parse(await apiRequest(`/api/clients/${clientId}/sessions`))
        .data.map(toTreatmentSession),
  })
}

export async function saveTreatmentSession(
  clientId: string,
  session: TreatmentSession,
  record: TreatmentRecord,
): Promise<TreatmentSession> {
  const body = await apiRequest(`/api/clients/${clientId}/sessions/${session.id}`, {
    method: 'PUT',
    body: requestDocument('treatment-sessions', { ...record, revision: session.revision }, session.id),
  })
  return toTreatmentSession(z.object({ data: treatmentSessionSchema }).parse(body).data)
}
