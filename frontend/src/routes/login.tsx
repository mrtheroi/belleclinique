import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { LoginPage } from '@/modules/auth/login-page'

const loginSearchSchema = z.object({
  invitacion: z.enum(['aceptada']).optional().catch(undefined),
})

export const Route = createFileRoute('/login')({
  validateSearch: loginSearchSchema,
  component: LoginRoute,
})

function LoginRoute() {
  const { invitacion } = Route.useSearch()
  return <LoginPage passwordCreated={invitacion === 'aceptada'} />
}
