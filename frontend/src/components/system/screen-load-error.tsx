import { TriangleAlert } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ApiError } from '@/lib/api-client'
import { SYSTEM_UNAVAILABLE_MESSAGE } from './messages'

type ScreenLoadErrorProps = {
  title: string
  error: Error
}

/** What a screen shows when its data cannot be loaded: no access, or the system is down. */
export function ScreenLoadError({ title, error }: ScreenLoadErrorProps) {
  const forbidden = error instanceof ApiError && error.status === 403
  return (
    <>
      <PageHeader title={title} />
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertDescription>
          {forbidden ? 'No tienes acceso a esta pantalla.' : SYSTEM_UNAVAILABLE_MESSAGE}
        </AlertDescription>
      </Alert>
    </>
  )
}
