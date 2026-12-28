import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { ListPager } from '@/components/list-pager'
import { PageHeader } from '@/components/page-header'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { Button } from '@/components/ui/button'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { validationErrors } from '@/lib/validation-errors'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import { appointmentsQuery, clinicClock } from '@/modules/agenda/agenda-api'
import { useNow } from '@/modules/agenda/use-now'
import { ClientDataDialog } from './client-data-dialog'
import { ClientSearch, NobodyFound } from './client-search'
import { type Client, clientsQuery, registerClient, SEARCH_DELAY_MS } from './clients-api'
import { ClientsTable } from './clients-table'
import { NewClientDialog, type NewClientErrors } from './new-client-dialog'

export function ClientsPage() {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [pageNumber, setPageNumber] = useState(1)
  const [search, setSearch] = useState('')
  const term = useDebouncedValue(search.trim(), SEARCH_DELAY_MS)
  const { data: page, error } = useQuery(clientsQuery(pageNumber, term))
  // The header always counts every client, also while a search narrows the list.
  const { data: everyone } = useQuery(clientsQuery(1))
  const showToday = can(me, 'appointments.view')
  const now = useNow()
  const { data: todayAppointments } = useQuery({
    ...appointmentsQuery(clinicClock(now).date),
    enabled: showToday,
  })

  const [openClient, setOpenClient] = useState<Client | null>(null)
  const [newClientOpen, setNewClientOpen] = useState(false)
  const register = useMutation({
    mutationFn: registerClient,
    onSuccess: (client) => {
      void queryClient.invalidateQueries({ queryKey: ['clients'] })
      setNewClientOpen(false)
      notify(`${client.name} se agregó a pacientes`)
    },
  })

  if (error !== null) {
    return <ScreenLoadError title="Pacientes" error={error} />
  }

  const newClientErrors: NewClientErrors = validationErrors(register.error)
  const newClientFailed = register.error !== null && Object.keys(newClientErrors).length === 0

  const subtitle =
    everyone === undefined
      ? undefined
      : everyone.total === 1
        ? '1 paciente registrado'
        : `${everyone.total} pacientes registrados`

  return (
    <>
      <PageHeader title="Pacientes" {...(subtitle === undefined ? {} : { subtitle })}>
        <ClientSearch
          value={search}
          onChange={(value) => {
            setSearch(value)
            setPageNumber(1)
          }}
        />
        {can(me, 'clients.create') && (
          <Button
            onClick={() => {
              register.reset()
              setNewClientOpen(true)
            }}
          >
            <UserPlus />
            Nuevo paciente
          </Button>
        )}
      </PageHeader>
      {page !== undefined &&
        (page.clients.length === 0 && term !== '' ? (
          <NobodyFound term={term} />
        ) : (
          <ClientsTable
            clients={page.clients}
            showAllergies={can(me, 'records.view')}
            showToday={showToday}
            todayAppointments={todayAppointments}
            onOpenClient={setOpenClient}
          />
        ))}
      {page !== undefined && (
        <ListPager
          label="Páginas de pacientes"
          currentPage={page.currentPage}
          lastPage={page.lastPage}
          onPageChange={setPageNumber}
        />
      )}
      <ClientDataDialog client={openClient} onClose={() => setOpenClient(null)} onSaved={setOpenClient} linksToFile />
      <NewClientDialog
        open={newClientOpen}
        onOpenChange={setNewClientOpen}
        onSubmit={(client) => register.mutate(client)}
        errors={newClientErrors}
        formError={newClientFailed ? 'No pudimos guardar al paciente. Inténtalo de nuevo.' : undefined}
        isSubmitting={register.isPending}
        asksAllergies={can(me, 'records.view')}
      />
    </>
  )
}
