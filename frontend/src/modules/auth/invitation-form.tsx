import { TriangleAlert } from 'lucide-react'
import type { FormEvent } from 'react'
import { AccessCard } from '@/components/access-card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

export type NewPassword = { password: string; password_confirmation: string }
export type InvitationErrors = Partial<Record<'password' | 'password_confirmation', string>>

type InvitationFormProps = {
  email: string
  onSubmit: (values: NewPassword) => void
  isSubmitting: boolean
  errors: InvitationErrors
  linkError?: string | undefined
  canSubmit: boolean
}

export function InvitationForm({ email, onSubmit, isSubmitting, errors, linkError, canSubmit }: InvitationFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSubmit({
      password: String(form.get('password') ?? ''),
      password_confirmation: String(form.get('password_confirmation') ?? ''),
    })
  }

  return (
    <AccessCard>
      <div className="grid gap-1 text-center">
        <h1 className="text-section-title">Crea tu contraseña</h1>
        {email !== '' && (
          <p className="text-sm text-muted-foreground">
            Para entrar con <span className="font-medium text-foreground">{email}</span>
          </p>
        )}
      </div>
      {linkError !== undefined && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{linkError}</AlertDescription>
        </Alert>
      )}
      {canSubmit && (
        <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
          <Field data-invalid={errors.password !== undefined}>
            <FieldLabel htmlFor="invitation-password">Contraseña</FieldLabel>
            <Input
              id="invitation-password"
              name="password"
              type="password"
              autoComplete="new-password"
              aria-invalid={errors.password !== undefined}
            />
            {errors.password !== undefined && <FieldError>{errors.password}</FieldError>}
          </Field>
          <Field data-invalid={errors.password_confirmation !== undefined}>
            <FieldLabel htmlFor="invitation-password-confirmation">Confirma tu contraseña</FieldLabel>
            <Input
              id="invitation-password-confirmation"
              name="password_confirmation"
              type="password"
              autoComplete="new-password"
              aria-invalid={errors.password_confirmation !== undefined}
            />
            {errors.password_confirmation !== undefined && <FieldError>{errors.password_confirmation}</FieldError>}
          </Field>
          <Button type="submit" size="lg" disabled={isSubmitting}>
            Crear mi contraseña
          </Button>
        </form>
      )}
    </AccessCard>
  )
}
