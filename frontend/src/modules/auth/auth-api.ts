import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { ApiError, apiRequest } from '@/lib/api-client'

export const userSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  email: z.string(),
})

export type User = z.infer<typeof userSchema>

const userEnvelopeSchema = z.object({ data: userSchema })

export async function fetchCurrentUser(): Promise<User | null> {
  try {
    return userEnvelopeSchema.parse(await apiRequest('/api/me')).data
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
  const body = await apiRequest('/api/login', { method: 'POST', body: JSON.stringify(credentials) })
  return userEnvelopeSchema.parse(body).data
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
  await apiRequest('/api/invitations/accept', { method: 'POST', body: JSON.stringify(acceptance) })
}
