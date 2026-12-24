import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { ApiError, apiRequest } from '@/lib/api-client'
import { relatedIdentifiers, requestDocument, resourceSchema } from '@/lib/json-api'

const currentUserDocumentSchema = z.object({
  data: resourceSchema('users', { name: z.string(), email: z.string(), permissions: z.array(z.string()) }),
  included: z.array(resourceSchema('roles', { name: z.string() })).default([]),
})

export type User = { id: string; name: string; email: string; role: string | null; permissions: string[] }

function parseCurrentUser(body: unknown): User {
  const { data, included } = currentUserDocumentSchema.parse(body)
  const roleId = relatedIdentifiers(data, 'roles')[0]?.id
  const role = included.find((candidate) => candidate.id === roleId)?.attributes.name ?? null
  return { id: data.id, ...data.attributes, role }
}

export async function fetchCurrentUser(): Promise<User | null> {
  try {
    return parseCurrentUser(await apiRequest('/api/me?include=roles'))
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null
    }
    throw error
  }
}

/**
 * The signed-in user and their permissions. Asked again when someone comes back to the window after half a
 * minute, so a change of permissions reaches an open session without reloading.
 */
export const currentUserQuery = queryOptions({
  queryKey: ['auth', 'current-user'],
  queryFn: fetchCurrentUser,
  staleTime: 30_000,
})

export type Credentials = {
  email: string
  password: string
}

export async function login(credentials: Credentials): Promise<User> {
  await apiRequest('/sanctum/csrf-cookie')
  const body = await apiRequest('/api/login?include=roles', {
    method: 'POST',
    body: requestDocument('sessions', credentials),
  })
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
