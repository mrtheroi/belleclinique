import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { ApiError, apiRequest } from '@/lib/api-client'
import { requestDocument, resourceSchema } from '@/lib/json-api'

const currentUserDocumentSchema = z.object({
  data: resourceSchema('users', { name: z.string(), email: z.string(), permissions: z.array(z.string()) }),
})

export type User = { id: string; name: string; email: string; permissions: string[] }

function parseCurrentUser(body: unknown): User {
  const { data } = currentUserDocumentSchema.parse(body)
  return { id: data.id, ...data.attributes }
}

export async function fetchCurrentUser(): Promise<User | null> {
  try {
    return parseCurrentUser(await apiRequest('/api/me'))
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null
    }
    throw error
  }
}

export const currentUserQuery = queryOptions({
  queryKey: ['auth', 'current-user'],
  queryFn: fetchCurrentUser,
  staleTime: Infinity,
})

export type Credentials = {
  email: string
  password: string
}

export async function login(credentials: Credentials): Promise<User> {
  await apiRequest('/sanctum/csrf-cookie')
  const body = await apiRequest('/api/login', { method: 'POST', body: requestDocument('sessions', credentials) })
  return parseCurrentUser(body)
}

export async function logout(): Promise<void> {
  await apiRequest('/api/logout', { method: 'POST' })
}

export type InvitationAcceptance = {
  email: string
  token: string
  password: string
  password_confirmation: string
}

export async function acceptInvitation(acceptance: InvitationAcceptance): Promise<void> {
  await apiRequest('/sanctum/csrf-cookie')
  await apiRequest('/api/invitations/accept', { method: 'POST', body: requestDocument('invitations', acceptance) })
}
