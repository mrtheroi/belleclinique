import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { apiRequest } from '@/lib/api-client'
import { resourceSchema } from '@/lib/json-api'
import { roleSchema } from '@/modules/users/users-api'

export const ACTIONS = ['view', 'create', 'update', 'delete'] as const
export type Action = (typeof ACTIONS)[number]

const roleResourceSchema = resourceSchema('roles', {
  name: roleSchema,
  editable: z.boolean(),
  permissions: z.array(z.string()),
  users_count: z.number(),
})

const moduleResourceSchema = resourceSchema('permission-modules', {
  label: z.string(),
  description: z.string(),
  actions: z.array(z.enum(ACTIONS)),
})

export type RoleWithPermissions = { id: string } & z.infer<typeof roleResourceSchema>['attributes']
export type PermissionModule = { module: string } & z.infer<typeof moduleResourceSchema>['attributes']

function toRole(resource: z.infer<typeof roleResourceSchema>): RoleWithPermissions {
  return { id: resource.id, ...resource.attributes }
}

export const rolesQuery = queryOptions({
  queryKey: ['roles'],
  queryFn: async () =>
    z
      .object({ data: z.array(roleResourceSchema) })
      .parse(await apiRequest('/api/roles'))
      .data.map(toRole),
})

export const permissionCatalogQuery = queryOptions({
  queryKey: ['permission-catalog'],
  queryFn: async (): Promise<PermissionModule[]> =>
    z
      .object({ data: z.array(moduleResourceSchema) })
      .parse(await apiRequest('/api/permissions'))
      .data.map((resource) => ({ module: resource.id, ...resource.attributes })),
  staleTime: Infinity,
})

/** Grants or revokes one permission; the server answers with the role as it stays. */
export async function setPermission(
  roleId: string,
  permission: string,
  granted: boolean,
): Promise<RoleWithPermissions> {
  const body = await apiRequest(`/api/roles/${roleId}/permissions/${permission}`, {
    method: granted ? 'PUT' : 'DELETE',
  })
  return toRole(z.object({ data: roleResourceSchema }).parse(body).data)
}

/** The permissions a role keeps after one change, by the same rules the server applies. */
export function withPermissionChange(permissions: string[], permission: string, granted: boolean): string[] {
  const module = permission.split('.')[0]
  if (granted) {
    return [...new Set([...permissions, `${module}.view`, permission])]
  }
  if (permission === `${module}.view`) {
    return permissions.filter((current) => !current.startsWith(`${module}.`))
  }
  return permissions.filter((current) => current !== permission)
}
