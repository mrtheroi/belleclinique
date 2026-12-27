import { minutesOf } from './agenda-api'

/** The day grid of the design: 9:00 to 18:00, 66 px per hour. */
export const HOUR_HEIGHT = 66
export const OPENS_AT_HOUR = 9
export const CLOSES_AT_HOUR = 18

/** How far down the grid a time of day («09:30») sits, in px. */
export function offsetOf(time: string): number {
  return ((minutesOf(time) - OPENS_AT_HOUR * 60) / 60) * HOUR_HEIGHT
}

type Placed = { id: string; starts_at: string; ends_at: string }

/** Which share of the column each appointment takes, so overlapping ones (a missed one and the one booked again
 * at its time) sit side by side instead of covering each other. */
export function lanesOf(appointments: readonly Placed[]): Map<string, { lane: number; lanes: number }> {
  const placed = new Map<string, { lane: number; lanes: number }>()
  const sorted = [...appointments].sort((a, b) => minutesOf(a.starts_at) - minutesOf(b.starts_at))
  let group: { id: string; lane: number }[] = []
  let laneEnds: number[] = []
  let groupEnds = -1
  const close = () => {
    for (const item of group) placed.set(item.id, { lane: item.lane, lanes: laneEnds.length })
    group = []
    laneEnds = []
  }
  for (const item of sorted) {
    const starts = minutesOf(item.starts_at)
    const ends = minutesOf(item.ends_at)
    if (starts >= groupEnds) close()
    const free = laneEnds.findIndex((end) => end <= starts)
    const lane = free === -1 ? laneEnds.length : free
    laneEnds[lane] = ends
    group.push({ id: item.id, lane })
    groupEnds = Math.max(groupEnds, ends)
  }
  close()
  return placed
}
