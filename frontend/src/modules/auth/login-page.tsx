import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { SYSTEM_UNAVAILABLE_MESSAGE } from '@/components/system/messages'
import { ApiError } from '@/lib/api-client'
import { currentUserQuery, login } from '@/modules/auth/auth-api'
import { LoginForm } from '@/modules/auth/login-form'

export function LoginPage({ passwordCreated = false }: { passwordCreated?: boolean }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const signIn = useMutation({
    mutationFn: login,
    onSuccess: async (user) => {
      queryClient.setQueryData(currentUserQuery.queryKey, user)
      await navigate({ to: '/' })
    },
  })

  return (
    <LoginForm
      onSubmit={(credentials) => signIn.mutate(credentials)}
      isSubmitting={signIn.isPending}
      error={credentialsError(signIn.error)}
      systemError={systemError(signIn.error)}
      notice={passwordCreated ? 'Tu contraseña está lista. Ya puedes entrar.' : undefined}
    />
  )
}

function credentialsError(error: Error | null): string | undefined {
  if (!(error instanceof ApiError)) {
    return undefined
  }
  if (error.status === 422) {
    return 'El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.'
  }
  if (error.status === 429) {
    return 'Hiciste tres intentos fallidos. Espera un minuto e inténtalo de nuevo.'
  }
  return undefined
}

function systemError(error: Error | null): string | undefined {
  if (error === null || credentialsError(error) !== undefined) {
    return undefined
  }
  return SYSTEM_UNAVAILABLE_MESSAGE
}
