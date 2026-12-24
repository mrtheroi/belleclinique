import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { SYSTEM_UNAVAILABLE_MESSAGE } from '@/components/system/messages'
import { validationErrors } from '@/lib/validation-errors'
import { acceptInvitation } from '@/modules/auth/auth-api'
import { InvitationForm } from '@/modules/auth/invitation-form'

const INVALID_LINK_MESSAGE = 'Este enlace ya no sirve. Pide a Administración que te reenvíe la invitación.'

type InvitationPageProps = {
  token: string
  email: string
}

export function InvitationPage({ token, email }: InvitationPageProps) {
  const navigate = useNavigate()
  const accept = useMutation({
    mutationFn: acceptInvitation,
    onSuccess: async () => {
      await navigate({ to: '/login', search: { invitacion: 'aceptada' } })
    },
  })

  const linkIsComplete = token !== '' && email !== ''
  const errors = validationErrors(accept.error)
  const hasFieldErrors = Object.keys(errors).length > 0

  let linkError: string | undefined
  if (!linkIsComplete) {
    linkError = INVALID_LINK_MESSAGE
  } else if (errors.token !== undefined) {
    linkError = errors.token
  } else if (accept.error !== null && !hasFieldErrors) {
    linkError = SYSTEM_UNAVAILABLE_MESSAGE
  }

  return (
    <InvitationForm
      email={email}
      onSubmit={(values) => accept.mutate({ email, token, ...values })}
      isSubmitting={accept.isPending}
      errors={{
        ...(errors.password === undefined ? {} : { password: errors.password }),
        ...(errors.password_confirmation === undefined ? {} : { password_confirmation: errors.password_confirmation }),
      }}
      linkError={linkError}
      canSubmit={linkIsComplete}
    />
  )
}
