import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { InvitationPage } from '@/modules/auth/invitation-page'

const invitationSearchSchema = z.object({
  token: z.string().catch(''),
  email: z.string().catch(''),
})

export const Route = createFileRoute('/invitacion')({
  validateSearch: invitationSearchSchema,
  component: InvitationRoute,
})

function InvitationRoute() {
  const { token, email } = Route.useSearch()
  return <InvitationPage token={token} email={email} />
}
