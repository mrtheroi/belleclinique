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
import { UsersPager } from './users-pager'
import { UsersTable } from './users-table'
import { type UserChanges, type UserListItem, inviteUser, resendInvitation, updateUser, usersQuery } from './users-api'

/** How the count of users with access changes when a user is replaced by its updated version. */
function activeDelta(users: UserListItem[], updated: UserListItem): number {
  const before = users.find((user) => user.id === updated.id)
  const hadAccess = before !== undefined && before.status !== 'inactive'
  const hasAccess = updated.status !== 'inactive'
  return Number(hasAccess) - Number(hadAccess)
}

const SAVE_FAILED_MESSAGE = 'No pudimos guardar el cambio. Inténtalo de nuevo.'

export function UsersPage() {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const [pageNumber, setPageNumber] = useState(1)
  const usersPageQuery = usersQuery(pageNumber)
  const { data: page, error: usersError } = useQuery(usersPageQuery)
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [now] = useState(() => new Date())

  const update = useMutation({
    mutationFn: ({ user, changes }: { user: UserListItem; changes: UserChanges; notice: string }) =>
      updateUser(user.id, changes),
    onSuccess: (updated, { notice }) => {
      queryClient.setQueryData(usersPageQuery.queryKey, (current) =>
        current === undefined
          ? current
          : {
              ...current,
              users: current.users.map((user) => (user.id === updated.id ? updated : user)),
              active: current.active + activeDelta(current.users, updated),
            },
      )
      notify(notice)
    },
    onError: () => notify(SAVE_FAILED_MESSAGE, 'error'),
  })

  const [inviteOpen, setInviteOpen] = useState(false)
  const invite = useMutation({
    mutationFn: inviteUser,
    onSuccess: (invited) => {
      queryClient.setQueryData(usersPageQuery.queryKey, (current) =>
        current === undefined
          ? current
          : {
              ...current,
              users: [...current.users, invited],
              total: current.total + 1,
              active: current.active + 1,
            },
      )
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
          <AlertDescription>
            {forbidden ? 'No tienes acceso a esta pantalla.' : SYSTEM_UNAVAILABLE_MESSAGE}
          </AlertDescription>
        </Alert>
      </>
    )
  }

  const inviteErrors: InviteErrors = validationErrors(invite.error)
  const inviteFailed = invite.error !== null && Object.keys(inviteErrors).length === 0

  const subtitle = page === undefined ? undefined : `${page.active} activos de ${page.total}`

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
      {page !== undefined && me !== null && (
        <UsersTable
          users={page.users}
          currentUserId={me.id}
          now={now}
          onRoleChange={(user, role) =>
            update.mutate({
              user,
              changes: { role },
              notice: `${user.name} ahora es ${role}`,
            })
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
      {page !== undefined && (
        <UsersPager currentPage={page.currentPage} lastPage={page.lastPage} onPageChange={setPageNumber} />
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
