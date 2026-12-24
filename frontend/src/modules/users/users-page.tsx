import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { TriangleAlert, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { SYSTEM_UNAVAILABLE_MESSAGE } from '@/components/system/messages'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api-client'
import { useNotify } from '@/components/notice/notice-context'
import { validationErrors } from '@/lib/validation-errors'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { type InviteErrors, InviteUserDialog } from './invite-user-dialog'
import { UsersTable } from './users-table'
import {
  type UserChanges,
  type UserListItem,
  inviteUser,
  resendInvitation,
  updateUser,
  usersQuery,
} from './users-api'

const SAVE_FAILED_MESSAGE = 'No pudimos guardar el cambio. Inténtalo de nuevo.'

export function UsersPage() {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const { data: users, error: usersError } = useQuery(usersQuery)
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [now] = useState(() => new Date())

  const update = useMutation({
    mutationFn: ({ user, changes }: { user: UserListItem; changes: UserChanges; notice: string }) =>
      updateUser(user.id, changes),
    onSuccess: (updated, { notice }) => {
      queryClient.setQueryData(usersQuery.queryKey, (current) =>
        current?.map((user) => (user.id === updated.id ? updated : user)),
      )
      notify(notice)
    },
    onError: () => notify(SAVE_FAILED_MESSAGE, 'error'),
  })

  const [inviteOpen, setInviteOpen] = useState(false)
  const invite = useMutation({
    mutationFn: inviteUser,
    onSuccess: (invited) => {
      queryClient.setQueryData(usersQuery.queryKey, (current) => [...(current ?? []), invited])
      setInviteOpen(false)
      notify(`Invitación creada para ${invited.name}`)
    },
  })

  const resend = useMutation({
    mutationFn: (user: UserListItem) => resendInvitation(user.id),
    onSuccess: (_result, user) => notify(`Invitación reenviada a ${user.name}`),
    onError: () => notify(SAVE_FAILED_MESSAGE, 'error'),
  })

  if (usersError !== null) {
    const forbidden = usersError instanceof ApiError && usersError.status === 403
    return (
      <>
        <PageHeader title="Usuarios" />
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>{forbidden ? 'No tienes acceso a esta pantalla.' : SYSTEM_UNAVAILABLE_MESSAGE}</AlertDescription>
        </Alert>
      </>
    )
  }

  const inviteErrors: InviteErrors = validationErrors(invite.error)
  const inviteFailed = invite.error !== null && Object.keys(inviteErrors).length === 0

  const subtitle =
    users === undefined
      ? undefined
      : `${users.filter((user) => user.status !== 'inactive').length} activos de ${users.length}`

  return (
    <>
      <PageHeader title="Usuarios" {...(subtitle === undefined ? {} : { subtitle })}>
        <Button
          onClick={() => {
            invite.reset()
            setInviteOpen(true)
          }}
        >
          <UserPlus />
          Invitar usuario
        </Button>
      </PageHeader>
      {users !== undefined && me !== null && (
        <UsersTable
          users={users}
          currentUserId={me.id}
          now={now}
          onRoleChange={(user, role) =>
            update.mutate({ user, changes: { role }, notice: `${user.name} ahora es ${role}` })
          }
          onResendInvitation={(user) => resend.mutate(user)}
          onAccessChange={(user, isActive) =>
            update.mutate({
              user,
              changes: { is_active: isActive },
              notice: `${user.name}: acceso ${isActive ? 'activado' : 'suspendido'}`,
            })
          }
        />
      )}
      <InviteUserDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onSubmit={(values) => invite.mutate(values)}
        errors={inviteErrors}
        formError={inviteFailed ? 'No pudimos enviar la invitación. Inténtalo de nuevo.' : undefined}
        isSubmitting={invite.isPending}
      />
    </>
  )
}
