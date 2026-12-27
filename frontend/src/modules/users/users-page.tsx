import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { SAVE_FAILED_MESSAGE } from '@/components/system/messages'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { ListPager } from '@/components/list-pager'
import { Button } from '@/components/ui/button'
import { useNotify } from '@/components/notice/notice-context'
import { validationErrors } from '@/lib/validation-errors'
import { currentUserQuery } from '@/modules/auth/auth-api'
import {
  SpecialistDialog,
  type SpecialistProfile,
  type SpecialistRemoval,
} from '@/modules/specialists/specialist-dialog'
import { specialistsQuery } from '@/modules/specialists/specialists-api'
import { type InviteErrors, InviteUserDialog } from './invite-user-dialog'
import { UsersTable } from './users-table'
import {
  type UserChanges,
  type UserListItem,
  inviteUser,
  resendInvitation,
  roleSchema,
  updateUser,
  usersQuery,
} from './users-api'

/** How the count of users with access changes when a user is replaced by its updated version. */
function activeDelta(users: UserListItem[], updated: UserListItem): number {
  const before = users.find((user) => user.id === updated.id)
  const hadAccess = before !== undefined && before.is_active
  const hasAccess = updated.is_active
  return Number(hasAccess) - Number(hadAccess)
}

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
      // The server decides on which page the new user lands and how many pages there are now.
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      setInviteOpen(false)
      notify(`Invitación creada para ${invited.name}`)
    },
  })

  const [specialistOf, setSpecialistOf] = useState<UserListItem | null>(null)
  const { data: roomsInUse } = useQuery({ ...specialistsQuery, enabled: specialistOf !== null })
  // Choosing the role «Especialista» for someone without a profile asks for it first, and saves both together.
  const [givesSpecialistRole, setGivesSpecialistRole] = useState(false)
  const saveSpecialist = useMutation({
    mutationFn: ({ user, profile, withRole }: { user: UserListItem; profile: SpecialistProfile; withRole: boolean }) =>
      updateUser(user.id, withRole ? { role: 'Especialista', specialist: profile } : { specialist: profile }),
    onSuccess: (updated, { user }) => {
      queryClient.setQueryData(usersPageQuery.queryKey, (current) =>
        current === undefined
          ? current
          : {
              ...current,
              users: current.users.map((each) => (each.id === updated.id ? updated : each)),
              specialists: current.specialists + Number(user.specialist === null && updated.specialist !== null),
            },
      )
      void queryClient.invalidateQueries({ queryKey: specialistsQuery.queryKey })
      setSpecialistOf(null)
      notify(user.specialist === null ? `${user.name} ya es especialista` : `Datos de ${user.name} actualizados`)
    },
  })

  function openSpecialistDialog(user: UserListItem, withRole: boolean) {
    saveSpecialist.reset()
    removeSpecialist.reset()
    setGivesSpecialistRole(withRole)
    setSpecialistOf(user)
  }

  const removeSpecialist = useMutation({
    mutationFn: ({ user, removal }: { user: UserListItem; removal: SpecialistRemoval }) =>
      updateUser(user.id, {
        specialist: null,
        ...(removal.handOverTo === undefined ? {} : { hand_over_to: removal.handOverTo }),
        ...(removal.role === undefined ? {} : { role: roleSchema.parse(removal.role) }),
      }),
    onSuccess: (updated, { user, removal }) => {
      queryClient.setQueryData(usersPageQuery.queryKey, (current) =>
        current === undefined
          ? current
          : {
              ...current,
              users: current.users.map((each) => (each.id === updated.id ? updated : each)),
              specialists: current.specialists - 1,
            },
      )
      // The specialist who receives her patients now has more in her charge; only the server knows how many.
      if (typeof removal.handOverTo === 'string') void queryClient.invalidateQueries({ queryKey: ['users'] })
      void queryClient.invalidateQueries({ queryKey: specialistsQuery.queryKey })
      setSpecialistOf(null)
      notify(`${user.name} ya no es especialista`)
    },
  })

  const resend = useMutation({
    mutationFn: (user: UserListItem) => resendInvitation(user.id),
    onSuccess: (_result, user) => notify(`Invitación reenviada a ${user.name}`),
    onError: () => notify(SAVE_FAILED_MESSAGE, 'error'),
  })

  if (usersError !== null) {
    return <ScreenLoadError title="Usuarios" error={usersError} />
  }

  const inviteErrors: InviteErrors = validationErrors(invite.error)
  const specialistErrors = validationErrors(saveSpecialist.error)
  const specialistFieldErrors = {
    areas: specialistErrors['specialist/areas'],
    room: specialistErrors['specialist/room'],
  }
  const specialistFailed =
    saveSpecialist.isError && specialistFieldErrors.areas === undefined && specialistFieldErrors.room === undefined
  const removalServerErrors = validationErrors(removeSpecialist.error)
  const removalErrors = { handOverTo: removalServerErrors.hand_over_to, role: removalServerErrors.role }
  const removalFailed =
    removeSpecialist.isError && removalErrors.handOverTo === undefined && removalErrors.role === undefined
  const inviteFailed = invite.error !== null && Object.keys(inviteErrors).length === 0

  const specialists = page?.specialists ?? 0
  const subtitle =
    page === undefined
      ? undefined
      : `${page.active} activos de ${page.total}, ${specialists} ${specialists === 1 ? 'especialista' : 'especialistas'}`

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
          onRoleChange={(user, role) => {
            if (role === 'Especialista' && user.specialist === null) {
              openSpecialistDialog(user, true)
              return
            }
            update.mutate({
              user,
              changes: { role },
              notice: `${user.name} ahora es ${role}`,
            })
          }}
          onResendInvitation={(user) => resend.mutate(user)}
          onSpecialistEdit={(user) => openSpecialistDialog(user, false)}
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
        <ListPager
          label="Páginas de usuarios"
          currentPage={page.currentPage}
          lastPage={page.lastPage}
          onPageChange={setPageNumber}
        />
      )}
      <SpecialistDialog
        user={
          specialistOf === null
            ? null
            : { ...specialistOf, ...(givesSpecialistRole ? { newRole: 'Especialista' } : {}) }
        }
        others={(roomsInUse ?? []).filter((each) => each.id !== specialistOf?.id)}
        onClose={() => setSpecialistOf(null)}
        onSubmit={(profile) =>
          specialistOf !== null && saveSpecialist.mutate({ user: specialistOf, profile, withRole: givesSpecialistRole })
        }
        onRemove={(removal) => specialistOf !== null && removeSpecialist.mutate({ user: specialistOf, removal })}
        errors={specialistFieldErrors}
        removalErrors={removalErrors}
        formError={specialistFailed || removalFailed ? 'No pudimos guardar los datos. Inténtalo de nuevo.' : undefined}
        isSubmitting={saveSpecialist.isPending || removeSpecialist.isPending}
      />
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
