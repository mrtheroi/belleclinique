import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'

export const CLIENTS_PAGE_SIZE = 25

export const SEARCH_DELAY_MS = 300

export const SEXES = ['female', 'male'] as const
export type Sex = (typeof SEXES)[number]

export const SEX_LABELS: Record<Sex, string> = { female: 'Mujer', male: 'Hombre' }

export const MARITAL_STATUSES = ['single', 'married', 'other'] as const
export type MaritalStatus = (typeof MARITAL_STATUSES)[number]

/** «Soltera», «Soltero», or «Soltero(a)» while the sex is not known; «Otro» stays as it is. */
export function maritalStatusLabel(status: MaritalStatus, sex: Sex | null | ''): string {
  if (status === 'other') return 'Otro'
  const stem = status === 'single' ? 'Solter' : 'Casad'
  return stem + (sex === 'female' ? 'a' : sex === 'male' ? 'o' : 'o(a)')
}

const clientAttributes = {
  name: z.string(),
  sex: z.enum(SEXES).nullable(),
  birth_date: z.string().nullable(),
  marital_status: z.enum(MARITAL_STATUSES).nullable(),
  occupation: z.string().nullable(),
  language: z.string().nullable(),
  religion: z.string().nullable(),
  address: z.string().nullable(),
  // Only people who can see the clinical records get these four. Null allergies: nobody asked yet.
  has_allergies: z.boolean().nullable().optional(),
  allergies: z.string().nullable().optional(),
  // Null while nobody has started it.
  clinical_history_status: z.enum(['draft', 'complete']).nullable().optional(),
  photos_consent_signed: z.boolean().optional(),
  phone: z.string(),
  email: z.string().nullable(),
  age: z.number().nullable(),
  registered_on: z.string(),
  // A visit is a finished appointment.
  visits_count: z.number(),
  last_visit_on: z.string().nullable(),
  specialist: z.object({ id: z.string(), name: z.string() }).nullable(),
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

/** How many patients still need their clinical history completed. */
export const pendingHistoriesQuery = queryOptions({
  queryKey: ['clients', 'pending-histories'],
  queryFn: async (): Promise<number> => {
    const query = new URLSearchParams({ 'filter[clinical_history]': 'incomplete', 'page[size]': '1' })
    return clientsDocumentSchema.parse(await apiRequest(`/api/clients?${query.toString()}`)).meta.page.total
  },
})

/** A ten-digit phone the way people read it: 55 1234 5678. */
export function formatPhone(phone: string): string {
  return /^\d{10}$/.test(phone) ? maskPhone(phone) : phone
}

/** The personal data as the form holds them: blank text is what is not filled in yet. */
export type NewClient = {
  name: string
  sex: Sex | ''
  phone: string
  email: string
  birth_date: string
  marital_status: MaritalStatus | ''
  occupation: string
  language: string
  religion: string
  address: string
  /** Left out when the person filling the form cannot see the clinical records. */
  has_allergies?: boolean | null
  allergies?: string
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

/** Today on this computer's calendar, as YYYY-MM-DD. */
export function today(): string {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}
