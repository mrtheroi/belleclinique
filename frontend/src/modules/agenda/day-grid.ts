import { minutesOf } from './agenda-api'

/** The day grid of the design: 9:00 to 18:00, 66 px per hour. */
export const HOUR_HEIGHT = 66
export const OPENS_AT_HOUR = 9
export const CLOSES_AT_HOUR = 18

/** How far down the grid a time of day («09:30») sits, in px. */
export function offsetOf(time: string): number {
  return ((minutesOf(time) - OPENS_AT_HOUR * 60) / 60) * HOUR_HEIGHT
}
