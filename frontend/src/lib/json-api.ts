import { z } from 'zod'

export const JSON_API_MEDIA_TYPE = 'application/vnd.api+json'

export const identifierSchema = z.object({ id: z.string(), type: z.string() })

const relationshipSchema = z.object({
  data: z.union([identifierSchema, z.array(identifierSchema), z.null()]),
})

/** A resource object of the given type whose attributes match the shape. */
export function resourceSchema<Type extends string, Shape extends z.ZodRawShape>(type: Type, attributes: Shape) {
  return z.object({
    id: z.string(),
    type: z.literal(type),
    attributes: z.object(attributes),
    relationships: z.record(z.string(), relationshipSchema).optional(),
  })
}

/** The identifiers a relationship of the resource points to. */
export function relatedIdentifiers(
  resource: { relationships?: Record<string, z.infer<typeof relationshipSchema>> | undefined },
  name: string,
): z.infer<typeof identifierSchema>[] {
  const data = resource.relationships?.[name]?.data
  if (data === undefined || data === null) return []
  return Array.isArray(data) ? data : [data]
}

/** The body of a JSON:API request. */
export function requestDocument(type: string, attributes: Record<string, unknown>, id?: string): string {
  return JSON.stringify({ data: { type, ...(id === undefined ? {} : { id }), attributes } })
}
