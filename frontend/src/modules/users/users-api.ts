import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'

export const ROLES = ['Administración', 'Asistente'] as const

export const roleSchema = z.enum(ROLES)
export type Role = z.infer<typeof roleSchema>

export const userListItemSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
  status: z.enum(['active', 'inactive', 'invited']),
  last_login_at: z.string().nullable(),
})

export type UserListItem = z.infer<typeof userListItemSchema>

const userListSchema = z.object({ data: z.array(userListItemSchema) })

export const usersQuery = queryOptions({
  queryKey: ['users'],
  queryFn: async () => userListSchema.parse(await apiRequest('/api/users')).data,
})

export type UserChanges = { role?: Role; is_active?: boolean }

const userEnvelopeSchema = z.object({ data: userListItemSchema })

export async function updateUser(id: number, changes: UserChanges): Promise<UserListItem> {
  const body = await apiRequest(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify(changes) })
  return userEnvelopeSchema.parse(body).data
}

export async function inviteUser(values: { name: string; email: string; role: Role }): Promise<UserListItem> {
  const body = await apiRequest('/api/users', { method: 'POST', body: JSON.stringify(values) })
  return userEnvelopeSchema.parse(body).data
}

export async function resendInvitation(id: number): Promise<void> {
  await apiRequest(`/api/users/${id}/invitation`, { method: 'POST' })
}
