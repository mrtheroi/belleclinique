import { CircleCheck, TriangleAlert } from 'lucide-react'
import type { FormEvent } from 'react'
import { AccessCard } from '@/components/access-card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { Credentials } from '@/modules/auth/auth-api'

type LoginFormProps = {
  onSubmit: (credentials: Credentials) => void
  isSubmitting: boolean
  error?: string | undefined
  systemError?: string | undefined
  notice?: string | undefined
}

export function LoginForm({ onSubmit, isSubmitting, error, systemError, notice }: LoginFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSubmit({ email: String(form.get('email') ?? ''), password: String(form.get('password') ?? '') })
  }

  return (
    <AccessCard>
      {notice !== undefined && (
        <Alert>
          <CircleCheck aria-hidden="true" />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      {systemError !== undefined && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{systemError}</AlertDescription>
        </Alert>
      )}
      <form className="grid gap-4" onSubmit={handleSubmit}>
        <Field data-invalid={error !== undefined}>
          <FieldLabel htmlFor="login-email">Correo</FieldLabel>
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="nombre@example.com"
            aria-invalid={error !== undefined}
            aria-describedby={error === undefined ? undefined : 'login-error'}
          />
          {error !== undefined && <FieldError id="login-error">{error}</FieldError>}
        </Field>
        <Field>
          <FieldLabel htmlFor="login-password">Contraseña</FieldLabel>
          <Input id="login-password" name="password" type="password" autoComplete="current-password" />
        </Field>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          Entrar
        </Button>
      </form>
    </AccessCard>
  )
}
