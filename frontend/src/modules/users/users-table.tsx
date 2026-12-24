import { Mail } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { UserIdentity } from '@/components/user-identity'
import { formatLastAccess } from './format-last-access'
import { ROLES, type Role, roleSchema, type UserListItem } from './users-api'

type UsersTableProps = {
  users: UserListItem[]
  currentUserId: string
  now: Date
  onRoleChange: (user: UserListItem, role: Role) => void
  onAccessChange: (user: UserListItem, isActive: boolean) => void
  onResendInvitation: (user: UserListItem) => void
}

function StatusBadge({ status }: { status: UserListItem['status'] }) {
  if (status === 'invited') return <Badge variant="lavender">Invitación pendiente</Badge>
  if (status === 'active') return <Badge variant="success">Activo</Badge>
  return <Badge variant="muted">Inactivo</Badge>
}

export function UsersTable({
  users,
  currentUserId,
  now,
  onRoleChange,
  onAccessChange,
  onResendInvitation,
}: UsersTableProps) {
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Usuario</TableHead>
            <TableHead>Rol</TableHead>
            <TableHead>Último acceso</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>Acceso</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => {
            const isOwn = user.id === currentUserId
            return (
              <TableRow key={user.id}>
                <TableCell>
                  <UserIdentity name={user.name} detail={user.email} />
                </TableCell>
                <TableCell>
                  {isOwn ? (
                    user.role
                  ) : (
                    <Select
                      value={user.role}
                      onValueChange={(value) => onRoleChange(user, roleSchema.parse(value))}
                    >
                      <SelectTrigger aria-label={`Rol de ${user.name}`} className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map((role: Role) => (
                          <SelectItem key={role} value={role}>
                            {role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </TableCell>
                <TableCell>{formatLastAccess(user.last_login_at, now)}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={user.status} />
                    {user.status === 'invited' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Reenviar invitación a ${user.name}`}
                        onClick={() => onResendInvitation(user)}
                      >
                        <Mail />
                        Reenviar invitación
                      </Button>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  {isOwn ? (
                    <span>Tu cuenta</span>
                  ) : (
                    <Switch
                      aria-label={`Acceso de ${user.name}`}
                      checked={user.status !== 'inactive'}
                      onCheckedChange={(checked) => onAccessChange(user, checked)}
                    />
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}
