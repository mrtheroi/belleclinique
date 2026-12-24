import { z } from 'zod'
import { ApiError } from './api-client'

const errorDocumentSchema = z.object({
  errors: z.array(
    z.object({
      detail: z.string(),
      source: z.object({ pointer: z.string().optional(), parameter: z.string().optional() }).optional(),
    }),
  ),
})

const ATTRIBUTE_POINTER = '/data/attributes/'

/** First message per field of a JSON:API 422 response; empty for any other error. */
export function validationErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.status !== 422) {
    return {}
  }
  const parsed = errorDocumentSchema.safeParse(error.body)
  if (!parsed.success) {
    return {}
  }
  const messages: Record<string, string> = {}
  for (const { detail, source } of parsed.data.errors) {
    const pointer = source?.pointer
    const field = pointer?.startsWith(ATTRIBUTE_POINTER) === true ? pointer.slice(ATTRIBUTE_POINTER.length) : source?.parameter
    if (field !== undefined && messages[field] === undefined) {
      messages[field] = detail
    }
  }
  return messages
}
