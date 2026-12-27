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

/** The free stretches of 30 minutes or more from a time of day («12:20», rounded up to the quarter) until closing,
 * between the appointments that keep their time (a missed one frees it). */
export function freeHours(
  appointments: readonly (Placed & { status: string })[],
  from = `${OPENS_AT_HOUR}:00`,
): { starts: string; ends: string; minutes: number }[] {
  const closes = CLOSES_AT_HOUR * 60
  let cursor = Math.max(OPENS_AT_HOUR * 60, minutesOf(nextQuarter(from)))
  const busy = appointments
    .filter((item) => item.status !== 'no_show')
    .map((item) => [minutesOf(item.starts_at), minutesOf(item.ends_at)] as const)
    .sort(([a], [b]) => a - b)
  const gaps: { starts: string; ends: string; minutes: number }[] = []
  for (const [starts, ends] of [...busy, [closes, closes] as const]) {
    const until = Math.min(starts, closes)
    if (until - cursor >= 30) gaps.push({ starts: timeOf(cursor), ends: timeOf(until), minutes: until - cursor })
    cursor = Math.max(cursor, ends)
  }
  return gaps
}

/**
 * When the specialist is free again if an appointment of `minutes` started at `time`,
 * or null when nothing of hers is in the way. A no-show frees her time, as the server agrees.
 */
export function busyUntil(
  appointments: readonly { specialist_id: string; starts_at: string; ends_at: string; status: string }[],
  specialistId: string,
  time: string,
  minutes: number,
): string | null {
  const ends = timeOf(minutesOf(time) + minutes)
  const inTheWay = appointments.filter(
    (item) =>
      item.specialist_id === specialistId && item.status !== 'no_show' && item.starts_at < ends && item.ends_at > time,
  )
  return inTheWay.length === 0
    ? null
    : inTheWay
        .map((item) => item.ends_at)
        .sort()
        .at(-1)!
}

/** «09:20» → «09:30»: appointments start on a quarter of an hour. */
export function nextQuarter(time: string): string {
  return timeOf(Math.ceil(minutesOf(time) / 15) * 15)
}

export function timeOf(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

/** «1 h 30 min», «45 min», «9 h». */
export function lengthOf(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours > 0 ? `${hours} h` : '', rest > 0 ? `${rest} min` : ''].filter(Boolean).join(' ')
}
