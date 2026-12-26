import { z } from 'zod'

/** The areas of the clinic a specialist attends, in the order the clinic lists them. */
export const AREAS = ['facial', 'injectable', 'body'] as const

export const areaSchema = z.enum(AREAS)
export type Area = z.infer<typeof areaSchema>

const AREA_LABELS: Record<Area, string> = { facial: 'Faciales', injectable: 'Inyectables', body: 'Corporales' }

export function areaLabel(area: Area): string {
  return AREA_LABELS[area]
}
