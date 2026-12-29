import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'

export const PAYMENT_METHODS = ['card', 'transfer', 'cash'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  card: 'Tarjeta',
  transfer: 'Transferencia',
  cash: 'Efectivo',
}

const registerResourceSchema = resourceSchema('cash-registers', {
  opening_cash: z.number(),
  // On the clinic's clock.
  opened_on: z.string(),
  opened_at: z.string(),
  opened_by_name: z.string(),
  totals: z.object({ card: z.number(), transfer: z.number(), cash: z.number() }),
  expected_cash: z.number(),
})

/** The cash drawer from the moment it is opened until its cut. */
export type CashRegister = { id: string } & z.infer<typeof registerResourceSchema>['attributes']

/** The open register, or null when there is none. */
export const registerQuery = queryOptions({
  queryKey: ['cash-register'],
  queryFn: async (): Promise<CashRegister | null> => {
    const { data } = z
      .object({ data: registerResourceSchema.nullable() })
      .parse(await apiRequest('/api/cash-registers/current'))
    return data === null ? null : { id: data.id, ...data.attributes }
  },
})

export async function openRegister(openingCash: number | null): Promise<CashRegister> {
  const body = requestDocument('cash-registers', { opening_cash: openingCash })
  const { data } = z
    .object({ data: registerResourceSchema })
    .parse(await apiRequest('/api/cash-registers', { method: 'POST', body }))
  return { id: data.id, ...data.attributes }
}

const saleResourceSchema = resourceSchema('sales', {
  folio: z.string(),
  sold_at: z.string(),
  register_id: z.string(),
  client_name: z.string(),
  payment_method: z.enum(PAYMENT_METHODS),
  total: z.number(),
  lines: z.array(z.object({ name: z.string(), quantity: z.number(), is_product: z.boolean() })),
  cancellation: z.object({ by_name: z.string(), at: z.string(), reason: z.string() }).nullable(),
})

export type Sale = { id: string } & z.infer<typeof saleResourceSchema>['attributes']

/** The sales of a day (YYYY-MM-DD) on the clinic's calendar, the last one first. */
export function salesQuery(day: string) {
  return queryOptions({
    queryKey: ['sales', day],
    queryFn: async (): Promise<Sale[]> => {
      const query = new URLSearchParams({ 'filter[date]': day })
      const { data } = z
        .object({ data: z.array(saleResourceSchema) })
        .parse(await apiRequest(`/api/sales?${query.toString()}`))
      return data.map((sale) => ({ id: sale.id, ...sale.attributes }))
    },
  })
}

export async function cancelSale(id: string, reason: string): Promise<void> {
  const body = requestDocument('sale-cancellations', { reason })
  await apiRequest(`/api/sales/${id}/cancellation`, { method: 'POST', body })
}

/** Adds amounts in pesos without losing cents. */
export function addUp(amounts: number[]): number {
  return amounts.reduce((cents, amount) => cents + Math.round(amount * 100), 0) / 100
}

/** «8:55», as the design writes the time. */
export function formatTime(time: string): string {
  return time.replace(/^0/, '')
}
