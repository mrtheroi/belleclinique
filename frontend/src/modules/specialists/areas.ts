import { z } from 'zod'

/** The areas of the clinic a specialist attends, in the order the clinic lists them. */
export const AREAS = ['facial', 'injectable', 'body'] as const

export const areaSchema = z.enum(AREAS)
export type Area = z.infer<typeof areaSchema>

const AREA_LABELS: Record<Area, string> = { facial: 'Faciales', injectable: 'Inyectables', body: 'Corporales' }

export function areaLabel(area: Area): string {
  return AREA_LABELS[area]
}

const AREA_NAMES: Record<Area, string> = { facial: 'Facial', injectable: 'Inyectable', body: 'Corporal' }

/** «Facial»: the area of one service. */
export function areaName(area: Area): string {
  return AREA_NAMES[area]
}

/** «Inyectables y corporales»: her areas in one phrase, as the design writes them under her name. */
export function areasPhrase(areas: readonly Area[]): string {
  const words = AREAS.filter((area) => areas.includes(area)).map((area) => areaLabel(area).toLowerCase())
  const phrase = words.length > 1 ? `${words.slice(0, -1).join(', ')} y ${words.at(-1)}` : (words[0] ?? '')
  return phrase.charAt(0).toUpperCase() + phrase.slice(1)
}
