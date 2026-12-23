import { useRouter } from '@tanstack/react-router'
import { TriangleAlert } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { SYSTEM_UNAVAILABLE_MESSAGE } from '@/components/system/messages'

export function SystemUnavailable() {
  const router = useRouter()

  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="grid w-full max-w-sm gap-4">
        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{SYSTEM_UNAVAILABLE_MESSAGE}</AlertDescription>
        </Alert>
        <Button size="lg" onClick={() => void router.invalidate()}>
          Reintentar
        </Button>
      </div>
    </main>
  )
}
