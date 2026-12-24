const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function time(date: Date): string {
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`
}

const DAY_MS = 24 * 60 * 60 * 1000

export function formatLastAccess(lastLoginAt: string | null, now: Date): string {
  if (lastLoginAt === null) {
    return 'Aún no entra'
  }

  const date = new Date(lastLoginAt)
  const daysAgo = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS)
  if (daysAgo === 0) {
    return `Hoy, ${time(date)}`
  }
  if (daysAgo === 1) {
    return `Ayer, ${time(date)}`
  }

  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}
