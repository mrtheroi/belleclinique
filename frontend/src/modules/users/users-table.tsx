import { Mail, Pencil, Stethoscope } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { UserIdentity } from '@/components/user-identity'
import { AreaBadges } from '@/modules/specialists/area-badges'
import { formatLastAccess } from './format-last-access'
import { ROLES, type Role, roleSchema, type UserListItem } from './users-api'

type UsersTableProps = {
  users: UserListItem[]
  currentUserId: string
  now: Date
  onRoleChange: (user: UserListItem, role: Role) => void
  onAccessChange: (user: UserListItem, isActive: boolean) => void
  onResendInvitation: (user: UserListItem) => void
  onSpecialistEdit: (user: UserListItem) => void
}

function StatusBadge({ status }: { status: UserListItem['status'] }) {
  if (status === 'invited') return <Badge variant="lavender">Invitación pendiente</Badge>
  if (status === 'active') return <Badge variant="success">Activo</Badge>
  return <Badge variant="muted">Inactivo</Badge>
}

function SpecialistCell({ user, onEdit }: { user: UserListItem; onEdit: (user: UserListItem) => void }) {
  if (user.specialist !== null) {
    return (
      <div className="flex items-center gap-2">
        <div className="grid gap-1">
          <AreaBadges areas={user.specialist.areas} />
          <span className="text-xs text-muted-foreground">{user.specialist.room}</span>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          className="text-primary"
          aria-label={`Editar especialista: ${user.name}`}
          onClick={() => onEdit(user)}
        >
          <Pencil />
        </Button>
      </div>
    )
  }
  if (!user.is_active) return <span className="text-muted-foreground">No</span>
  return (
    <Button
      size="sm"
      variant="ghost"
      className="-ml-2.5 text-primary"
      aria-label={`Marcar como especialista a ${user.name}`}
      onClick={() => onEdit(user)}
    >
      <Stethoscope />
      Marcar como especialista
    </Button>
  )
}

export function UsersTable({
  users,
  currentUserId,
  now,
  onRoleChange,
  onAccessChange,
  onResendInvitation,
  onSpecialistEdit,
}: UsersTableProps) {
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Usuario</TableHead>
            <TableHead>Rol</TableHead>
            <TableHead>Especialista</TableHead>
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
                    <Select value={user.role} onValueChange={(value) => onRoleChange(user, roleSchema.parse(value))}>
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
                <TableCell>
                  <SpecialistCell user={user} onEdit={onSpecialistEdit} />
                </TableCell>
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
                  <div className="mt-1 text-xs text-muted-foreground">{formatLastAccess(user.last_login_at, now)}</div>
                </TableCell>
                <TableCell>
                  {isOwn ? (
                    <span>Tu cuenta</span>
                  ) : (
                    <Switch
                      aria-label={`Acceso de ${user.name}`}
                      checked={user.is_active}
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
