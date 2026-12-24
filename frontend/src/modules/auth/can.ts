import type { User } from './auth-api'

/** Whether the user may do something, as the server decides it: Administración can do everything. */
export function can(user: Pick<User, 'role' | 'permissions'> | null, permission: string): boolean {
  if (user === null) return false
  return user.role === 'Administración' || user.permissions.includes(permission)
}
