import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Search, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { ListPager } from '@/components/list-pager'
import { PageHeader } from '@/components/page-header'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { validationErrors } from '@/lib/validation-errors'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import { appointmentsQuery, clinicClock } from '@/modules/agenda/agenda-api'
import { useNow } from '@/modules/agenda/use-now'
import { ClientDataDialog } from './client-data-dialog'
import { type Client, clientsQuery, registerClient } from './clients-api'
import { ClientsTable } from './clients-table'
import { NewClientDialog, type NewClientErrors } from './new-client-dialog'

const SEARCH_DELAY_MS = 300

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
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Buscar por nombre o teléfono"
            placeholder="Buscar por nombre o teléfono"
            className="w-72 pl-8"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPageNumber(1)
            }}
          />
        </div>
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
          <Card className="px-6 py-10 text-center text-sm text-muted-foreground">
            Nadie coincide con “{term}”. Revisa el nombre o prueba con el teléfono.
          </Card>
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
