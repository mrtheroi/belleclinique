import { createFileRoute, redirect } from '@tanstack/react-router'
import { currentUserQuery } from '@/modules/auth/auth-api'

export const Route = createFileRoute('/')({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(currentUserQuery)
    if (user === null) {
      throw redirect({ to: '/login' })
    }
  },
  component: HomePage,
})

function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <h1 className="text-page-title">Belle Clinique</h1>
    </main>
  )
}
