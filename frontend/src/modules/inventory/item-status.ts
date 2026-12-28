import type { InventoryItem } from './inventory-api'

const DAYS_TO_WARN = 45

/** The last day (YYYY-MM-DD) that counts as about to expire. */
function warningLimit(today: string): string {
  const limit = new Date(`${today}T00:00:00Z`)
  limit.setUTCDate(limit.getUTCDate() + DAYS_TO_WARN)
  return limit.toISOString().slice(0, 10)
}

export function needsRestock({ stock, minimum }: InventoryItem): boolean {
  return stock < minimum
}

/** Whether some lot expires soon, or already did. */
export function isExpiring({ lots }: InventoryItem, today: string): boolean {
  const limit = warningLimit(today)
  return lots.some(({ expires_on }) => expires_on !== null && expires_on <= limit)
}

export type ItemStatus = 'out' | 'low' | 'expiring' | 'available'

export function statusOf(item: InventoryItem, today: string): ItemStatus {
  if (item.stock === 0) return 'out'
  if (needsRestock(item)) return 'low'
  return isExpiring(item, today) ? 'expiring' : 'available'
}
