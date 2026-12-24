import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'

export const CLIENTS_PAGE_SIZE = 25

export const MARITAL_STATUSES = ['single', 'married'] as const

export const MARITAL_STATUS_LABELS: Record<(typeof MARITAL_STATUSES)[number], string> = {
  single: 'Soltero(a)',
  married: 'Casado(a)',
}

const clientAttributes = {
  name: z.string(),
  birth_date: z.string(),
  marital_status: z.enum(MARITAL_STATUSES),
  occupation: z.string(),
  language: z.string(),
  religion: z.string(),
  address: z.string(),
  allergies: z.string(),
  phone: z.string(),
  email: z.string(),
  age: z.number(),
  registered_on: z.string(),
}

const clientResourceSchema = resourceSchema('clients', clientAttributes)

export type Client = { id: string } & z.infer<typeof clientResourceSchema>['attributes']

const clientsDocumentSchema = z.object({
  data: z.array(clientResourceSchema),
  meta: z.object({ page: z.object({ current_page: z.number(), last_page: z.number(), total: z.number() }) }),
})

export type ClientsPage = { clients: Client[]; currentPage: number; lastPage: number; total: number }

function toClient(resource: z.infer<typeof clientResourceSchema>): Client {
  return { id: resource.id, ...resource.attributes }
}

export function clientsQuery(pageNumber: number, search = '') {
  return queryOptions({
    queryKey: ['clients', { pageNumber, search }],
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<ClientsPage> => {
      const query = new URLSearchParams({ 'page[number]': String(pageNumber), 'page[size]': String(CLIENTS_PAGE_SIZE) })
      if (search !== '') query.set('filter[search]', search)
      const { data, meta } = clientsDocumentSchema.parse(await apiRequest(`/api/clients?${query.toString()}`))
      return {
        clients: data.map(toClient),
        currentPage: meta.page.current_page,
        lastPage: meta.page.last_page,
        total: meta.page.total,
      }
    },
  })
}

/** A ten-digit phone the way people read it: 55 1234 5678. */
export function formatPhone(phone: string): string {
  return /^\d{10}$/.test(phone) ? maskPhone(phone) : phone
}

export type NewClient = Omit<Client, 'id' | 'age' | 'registered_on' | 'marital_status'> & {
  marital_status: (typeof MARITAL_STATUSES)[number] | ''
}

export async function registerClient(client: NewClient): Promise<Client> {
  const body = await apiRequest('/api/clients', { method: 'POST', body: requestDocument('clients', client) })
  return toClient(z.object({ data: clientResourceSchema }).parse(body).data)
}

/** Corrects the personal data of a client: the same fields as registering one. */
export async function updateClient(id: string, client: NewClient): Promise<Client> {
  const body = await apiRequest(`/api/clients/${id}`, { method: 'PATCH', body: requestDocument('clients', client, id) })
  return toClient(z.object({ data: clientResourceSchema }).parse(body).data)
}

export function clientQuery(id: string) {
  return queryOptions({
    queryKey: ['client', id],
    queryFn: async (): Promise<Client> =>
      toClient(z.object({ data: clientResourceSchema }).parse(await apiRequest(`/api/clients/${id}`)).data),
  })
}

/** Whether what was written under allergies names any. */
export function hasAllergies(allergies: string): boolean {
  return !/^(ninguna|ninguno|no|negadas?|niega)\.?$/i.test(allergies.trim())
}

export const PHONE_DIGITS = 10

/** Keeps only the digits of what was typed, up to the ten a phone number has. */
export function phoneDigits(typed: string): string {
  return typed.replace(/\D/g, '').slice(0, PHONE_DIGITS)
}

/** Groups the digits typed so far as a phone number (55 1234 5678), as they are typed. */
export function maskPhone(digits: string): string {
  return [digits.slice(0, 2), digits.slice(2, 6), digits.slice(6, PHONE_DIGITS)].filter((part) => part !== '').join(' ')
}

const clientNoteResourceSchema = resourceSchema('client-notes', {
  body: z.string(),
  author_name: z.string(),
  written_on: z.string(),
})

export type ClientNote = { id: string } & z.infer<typeof clientNoteResourceSchema>['attributes']

function toClientNote(resource: z.infer<typeof clientNoteResourceSchema>): ClientNote {
  return { id: resource.id, ...resource.attributes }
}

/** The evolution notes of a client, newest first. */
export function clientNotesQuery(clientId: string) {
  return queryOptions({
    queryKey: ['client', clientId, 'notes'],
    queryFn: async (): Promise<ClientNote[]> =>
      z
        .object({ data: z.array(clientNoteResourceSchema) })
        .parse(await apiRequest(`/api/clients/${clientId}/notes`))
        .data.map(toClientNote),
  })
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** A calendar date (YYYY-MM-DD) with the month in letters, as the design writes it: 22 dic 2026. */
export function formatShortDate(date: string): string {
  const [year, month, day] = date.split('-')
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`
}

export async function writeClientNote(clientId: string, body: string): Promise<ClientNote> {
  const response = await apiRequest(`/api/clients/${clientId}/notes`, {
    method: 'POST',
    body: requestDocument('client-notes', { body }),
  })
  return toClientNote(z.object({ data: clientNoteResourceSchema }).parse(response).data)
}
