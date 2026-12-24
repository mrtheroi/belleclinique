import { type Query, type QueryClient, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Outlet, createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { NoticeProvider } from '@/components/notice/notice-provider'
import { TooltipProvider } from '@/components/ui/tooltip'
import { currentUserQuery, logout } from '@/modules/auth/auth-api'
import { AppSidebar } from '@/modules/shell/app-sidebar'
import { MobileTopBar } from '@/modules/shell/mobile-top-bar'

export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(currentUserQuery)
    if (user === null) {
      throw redirect({ to: '/login' })
    }
  },
  component: AppLayout,
})

function AppLayout() {
  const { data: user } = useSuspenseQuery(currentUserQuery)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const signOut = useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      forgetAccountData(queryClient)
      queryClient.setQueryData(currentUserQuery.queryKey, null)
      await navigate({ to: '/login' })
    },
  })

  // The session ended while the app was open: forget what it saw and go back to the login screen.
  useEffect(() => {
    if (user !== null) return
    forgetAccountData(queryClient)
    void navigate({ to: '/login' })
  }, [user, navigate, queryClient])

  if (user === null) {
    return null
  }

  return (
    <TooltipProvider>
      <NoticeProvider>
        <SidebarProvider className="h-svh overflow-hidden">
          <AppSidebar user={user} onSignOut={() => signOut.mutate()} />
          <SidebarInset className="min-w-0 overflow-y-auto">
            <MobileTopBar />
            <div className="mx-auto grid w-full max-w-[1280px] grid-cols-[minmax(0,1fr)] content-start gap-6 px-4 pt-6 pb-8 md:px-8">
              <Outlet />
            </div>
          </SidebarInset>
        </SidebarProvider>
      </NoticeProvider>
    </TooltipProvider>
  )
}

/** Drops every cached answer but the session itself, so the next account to sign in never sees them. */
function forgetAccountData(queryClient: QueryClient) {
  const notTheSession = { predicate: (query: Query) => query.queryKey[0] !== currentUserQuery.queryKey[0] }
  void queryClient.cancelQueries(notTheSession)
  queryClient.removeQueries(notTheSession)
}
