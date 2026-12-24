import { z } from 'zod'
import { ApiError } from './api-client'

const validationBodySchema = z.object({ errors: z.record(z.string(), z.array(z.string())) })

/** First message per field of a Laravel 422 response; empty for any other error. */
export function validationErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.status !== 422) {
    return {}
  }
  const parsed = validationBodySchema.safeParse(error.body)
  if (!parsed.success) {
    return {}
  }
  const messages: Record<string, string> = {}
  for (const [field, fieldMessages] of Object.entries(parsed.data.errors)) {
    const first = fieldMessages[0]
    if (first !== undefined) {
      messages[field] = first
    }
  }
  return messages
}
