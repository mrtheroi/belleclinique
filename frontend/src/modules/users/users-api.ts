import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { relatedIdentifiers, requestDocument, resourceSchema } from '@/lib/json-api'
import { type Area, areaSchema } from '@/modules/specialists/areas'

export const ROLES = ['Administración', 'Asistente', 'Especialista'] as const

export const roleSchema = z.enum(ROLES)
export type Role = z.infer<typeof roleSchema>

export const USERS_PAGE_SIZE = 25

const userResourceSchema = resourceSchema('users', {
  name: z.string(),
  email: z.string(),
  status: z.enum(['active', 'inactive', 'invited']),
  /** Access on its own: a pending invitation can be suspended too. */
  is_active: z.boolean(),
  last_login_at: z.string().nullable(),
  specialist: z.object({ areas: z.array(areaSchema), room: z.string(), patients: z.number() }).nullable(),
})

const roleResourceSchema = resourceSchema('roles', {
  name: roleSchema,
  editable: z.boolean(),
  permissions: z.array(z.string()),
})

type UserResource = z.infer<typeof userResourceSchema>
type RoleResource = z.infer<typeof roleResourceSchema>

export type UserListItem = UserResource['attributes'] & { id: string; role: Role }

export type UsersPage = {
  users: UserListItem[]
  currentPage: number
  lastPage: number
  total: number
  active: number
  /** Everyone with a specialist profile, on every page. */
  specialists: number
}

const usersDocumentSchema = z.object({
  data: z.array(userResourceSchema),
  included: z.array(roleResourceSchema).default([]),
  meta: z.object({
    page: z.object({ current_page: z.number(), last_page: z.number(), total: z.number() }),
    active: z.number(),
    specialists: z.number(),
  }),
})

const userDocumentSchema = z.object({
  data: userResourceSchema,
  included: z.array(roleResourceSchema).default([]),
})

function toListItem(user: UserResource, roles: RoleResource[]): UserListItem {
  const roleId = relatedIdentifiers(user, 'roles')[0]?.id
  const role = roles.find((candidate) => candidate.id === roleId)
  if (role === undefined) {
    throw new Error(`The role of user ${user.id} was not included.`)
  }
  return { id: user.id, ...user.attributes, role: role.attributes.name }
}

function parseUser(body: unknown): UserListItem {
  const { data, included } = userDocumentSchema.parse(body)
  return toListItem(data, included)
}

export function usersQuery(pageNumber: number) {
  return queryOptions({
    queryKey: ['users', pageNumber],
    queryFn: async (): Promise<UsersPage> => {
      const query = new URLSearchParams({
        include: 'roles',
        'page[number]': String(pageNumber),
        'page[size]': String(USERS_PAGE_SIZE),
      })
      const { data, included, meta } = usersDocumentSchema.parse(await apiRequest(`/api/users?${query.toString()}`))
      return {
        users: data.map((user) => toListItem(user, included)),
        currentPage: meta.page.current_page,
        lastPage: meta.page.last_page,
        total: meta.page.total,
        active: meta.active,
        specialists: meta.specialists,
      }
    },
  })
}

export type UserChanges = {
  role?: Role
  is_active?: boolean
  specialist?: { areas: Area[]; room: string } | null
  /** Who keeps her patients when her profile is removed; `null` leaves them without one. */
  hand_over_to?: string | null
}

export async function updateUser(id: string, changes: UserChanges): Promise<UserListItem> {
  const body = await apiRequest(`/api/users/${id}?include=roles`, {
    method: 'PATCH',
    body: requestDocument('users', changes, id),
  })
  return parseUser(body)
}

export async function inviteUser(values: {
  name: string
  email: string
  role: Role
  specialist?: { areas: Area[]; room: string }
}): Promise<UserListItem> {
  const body = await apiRequest('/api/users?include=roles', { method: 'POST', body: requestDocument('users', values) })
  return parseUser(body)
}

export async function resendInvitation(id: string): Promise<void> {
  await apiRequest(`/api/users/${id}/invitation`, { method: 'POST' })
}
