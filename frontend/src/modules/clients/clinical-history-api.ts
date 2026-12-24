import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'

export type Disease = 'diabetes' | 'hypertension' | 'cancer' | 'heart_disease'

/**
 * The answers as the API keeps them; every part is optional until the history is complete.
 * A field cleared on screen comes back as null: Laravel turns empty strings into null before storing them.
 */
export type HistoryAnswers = {
  hereditary?: Partial<Record<Disease, string[]>> & { cancer_type?: string | null }
  questions?: Partial<Record<string, { answer?: 'yes' | 'no'; details?: Record<string, string | null> }>>
  light_detail?: string | null
  gyneco?: Partial<Record<string, string | null>>
  reason?: string | null
  assessment?: Partial<Record<string, string | null>>
}

/** One yes/no question as answered. */
export type Answered = NonNullable<NonNullable<HistoryAnswers['questions']>[string]>

const historyResourceSchema = resourceSchema('clinical-histories', {
  status: z.enum(['draft', 'complete']),
  answers: z.custom<HistoryAnswers>((value) => typeof value === 'object' && value !== null),
  signed: z.boolean(),
  captured_by: z.string().nullable(),
  completed_on: z.string().nullable(),
})

export type ClinicalHistory = z.infer<typeof historyResourceSchema>['attributes']

const historyDocumentSchema = z.object({ data: historyResourceSchema.nullable() })

/** The history of a client, or null while nobody has started it. */
export function clinicalHistoryQuery(clientId: string) {
  return queryOptions({
    queryKey: ['clinical-history', clientId],
    queryFn: async (): Promise<ClinicalHistory | null> =>
      historyDocumentSchema.parse(await apiRequest(`/api/clients/${clientId}/clinical-history`)).data?.attributes ??
      null,
  })
}

export type HistorySave =
  | { answers: HistoryAnswers; complete: false }
  | { answers: HistoryAnswers; complete: true; signature: string; confirmed: true }

export async function saveClinicalHistory(clientId: string, save: HistorySave): Promise<ClinicalHistory> {
  const body = await apiRequest(`/api/clients/${clientId}/clinical-history`, {
    method: 'PUT',
    body: requestDocument('clinical-histories', save),
  })
  return z.object({ data: historyResourceSchema }).parse(body).data.attributes
}
