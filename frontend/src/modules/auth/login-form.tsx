import { TriangleAlert } from 'lucide-react'
import type { FormEvent } from 'react'
import logo from '@/assets/brand/belle-clinique-logo.png'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { Credentials } from '@/modules/auth/auth-api'

type LoginFormProps = {
  onSubmit: (credentials: Credentials) => void
  isSubmitting: boolean
  error?: string | undefined
  systemError?: string | undefined
}

export function LoginForm({ onSubmit, isSubmitting, error, systemError }: LoginFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSubmit({ email: String(form.get('email') ?? ''), password: String(form.get('password') ?? '') })
  }

  return (
    <main className="grid min-h-svh place-items-center p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="grid gap-6">
          <div className="flex justify-center">
            <img src={logo} alt="Belle Clinique" style={{ width: 219 }} className="h-auto shrink-0" />
          </div>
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
        </CardContent>
      </Card>
    </main>
  )
}
