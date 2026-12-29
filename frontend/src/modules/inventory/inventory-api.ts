import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'

export const ITEM_TYPES = ['injectable', 'cabin', 'retail'] as const
export type ItemType = (typeof ITEM_TYPES)[number]
export const ITEM_TYPE_LABELS: Record<ItemType, string> = { injectable: 'Inyectable', cabin: 'Cabina', retail: 'Venta' }

const itemResourceSchema = resourceSchema('inventory-items', {
  name: z.string(),
  type: z.enum(ITEM_TYPES),
  unit: z.string(),
  minimum: z.number(),
  // In pesos; null when it is not sold.
  price: z.number().nullable(),
  // Goes up with every movement.
  revision: z.number(),
  stock: z.number(),
  // Only those with something left, the first to expire first.
  lots: z.array(
    z.object({ id: z.string(), lot: z.string().nullable(), expires_on: z.string().nullable(), quantity: z.number() }),
  ),
})

const itemDocumentSchema = z.object({ data: itemResourceSchema })

export type InventoryItem = { id: string } & z.infer<typeof itemResourceSchema>['attributes']
export type InventoryLot = InventoryItem['lots'][number]

function toItem(resource: z.infer<typeof itemResourceSchema>): InventoryItem {
  return { id: resource.id, ...resource.attributes }
}

export const inventoryQuery = queryOptions({
  queryKey: ['inventory'],
  queryFn: async (): Promise<InventoryItem[]> =>
    z
      .object({ data: z.array(itemResourceSchema) })
      .parse(await apiRequest('/api/inventory-items'))
      .data.map(toItem),
})

/** What the dialog sends; a field left empty goes as `null`, so the server says what is missing. */
export type ItemFields = {
  name: string
  type: ItemType | null
  unit: string
  minimum: number | null
  price: number | null
}

export async function addItem(fields: ItemFields): Promise<InventoryItem> {
  const body = requestDocument('inventory-items', fields)
  return toItem(itemDocumentSchema.parse(await apiRequest('/api/inventory-items', { method: 'POST', body })).data)
}

export async function correctItem(id: string, fields: ItemFields): Promise<InventoryItem> {
  const body = requestDocument('inventory-items', fields, id)
  return toItem(
    itemDocumentSchema.parse(await apiRequest(`/api/inventory-items/${id}`, { method: 'PATCH', body })).data,
  )
}

export type Movement = { quantity: number | null; reason: string; revision: number } & (
  | { direction: 'in'; lot: string; expires_on: string | null }
  | { direction: 'out'; lot_id: string | null }
)

/** Answers with the article as it is left. */
export async function registerMovement(itemId: string, movement: Movement): Promise<InventoryItem> {
  const body = requestDocument('inventory-movements', movement)
  return toItem(
    itemDocumentSchema.parse(await apiRequest(`/api/inventory-items/${itemId}/movements`, { method: 'POST', body }))
      .data,
  )
}
