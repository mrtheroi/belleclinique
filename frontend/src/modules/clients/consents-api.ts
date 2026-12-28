import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'

const summary = {
  kind: z.enum(['procedure', 'photos', 'product']),
  title: z.string(),
  signed_on: z.string(),
  captured_by_name: z.string(),
}
const consentSchema = resourceSchema('consents', summary)
const signedConsentSchema = resourceSchema('consents', { ...summary, text: z.string(), signature: z.string() })
const previewSchema = resourceSchema('consent-previews', { title: z.string(), text: z.string(), text_hash: z.string() })

export type Consent = { id: string } & z.infer<typeof consentSchema>['attributes']
export type SignedConsent = { id: string } & z.infer<typeof signedConsentSchema>['attributes']
export type ConsentKind = Consent['kind']

/** What each consent needs to fill in its text. */
export type ConsentDetails =
  | { kind: 'procedure'; procedure: string }
  | { kind: 'photos'; use: string; face: string }
  | { kind: 'product'; treatment: string; product: string; zones: string }

/** The consents a patient has signed, newest first. */
export function consentsQuery(clientId: string) {
  return queryOptions({
    queryKey: ['client', clientId, 'consents'],
    queryFn: async (): Promise<Consent[]> =>
      z
        .object({ data: z.array(consentSchema) })
        .parse(await apiRequest(`/api/clients/${clientId}/consents`))
        .data.map(({ id, attributes }) => ({ id, ...attributes })),
  })
}

/** One of them, with the text and the drawing as they were signed. */
export function signedConsentQuery(clientId: string, consentId: string) {
  return queryOptions({
    queryKey: ['client', clientId, 'consent', consentId],
    queryFn: async (): Promise<SignedConsent> => {
      const body = await apiRequest(`/api/clients/${clientId}/consents/${consentId}`)
      const { id, attributes } = z.object({ data: signedConsentSchema }).parse(body).data
      return { id, ...attributes }
    },
  })
}

/** The text to read before signing; nothing is saved. */
export async function previewConsent(clientId: string, details: ConsentDetails) {
  const body = await apiRequest(`/api/clients/${clientId}/consents/preview`, {
    method: 'POST',
    body: requestDocument('consent-previews', details),
  })
  return z.object({ data: previewSchema }).parse(body).data.attributes
}

/** Signs the very text that was read, which its hash tells. */
export async function signConsent(
  clientId: string,
  details: ConsentDetails,
  signed: { text_hash: string; signature: string; confirmed: true },
): Promise<Consent> {
  const body = await apiRequest(`/api/clients/${clientId}/consents`, {
    method: 'POST',
    body: requestDocument('consents', { ...details, ...signed }),
  })
  const { id, attributes } = z.object({ data: consentSchema }).parse(body).data
  return { id, ...attributes }
}
