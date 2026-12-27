import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { PageHeader } from '@/components/page-header'
import { SAVE_FAILED_MESSAGE } from '@/components/system/messages'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import { validationErrors } from '@/lib/validation-errors'
import { AREAS, type Area, areaLabel } from '@/modules/specialists/areas'
import { specialistsQuery } from '@/modules/specialists/specialists-api'
import { ServiceDialog } from './service-dialog'
import { type Service, type ServiceFields, addService, servicesQuery, updateService } from './services-api'
import { ServicesTable } from './services-table'

/** «Valoración» and «VALORACION» are the same search. */
function searchable(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

const EVERY_AREA = 'all'

export function ServicesPage() {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const { data: services, error } = useQuery(servicesQuery)
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [search, setSearch] = useState('')
  const [area, setArea] = useState<Area | typeof EVERY_AREA>(EVERY_AREA)

  const switchService = useMutation({
    mutationFn: ({ service, isActive }: { service: Service; isActive: boolean }) =>
      updateService(service.id, { is_active: isActive }),
    onSuccess: (updated) => {
      queryClient.setQueryData(servicesQuery.queryKey, (current) =>
        current?.map((service) => (service.id === updated.id ? updated : service)),
      )
      notify(updated.is_active ? `${updated.name} ya se puede agendar` : `${updated.name} ya no se ofrece.`)
    },
    onError: () => notify(SAVE_FAILED_MESSAGE, 'error'),
  })

  const [editing, setEditing] = useState<Service | 'new' | null>(null)
  // The specialists list is for whoever can see patients; without it the dialog gives no hint.
  const { data: specialists } = useQuery({
    ...specialistsQuery,
    enabled: editing !== null && can(me, 'clients.view'),
  })
  const save = useMutation({
    mutationFn: ({ fields, corrected }: { fields: ServiceFields; corrected: Service | null }) =>
      corrected === null ? addService(fields) : updateService(corrected.id, fields),
    onSuccess: (saved, { corrected }) => {
      void queryClient.invalidateQueries({ queryKey: servicesQuery.queryKey })
      setEditing(null)
      notify(corrected === null ? `${saved.name} ya se puede agendar` : 'Servicio actualizado')
    },
  })

  const saveErrors = validationErrors(save.error)
  const saveFailed = save.error !== null && Object.keys(saveErrors).length === 0

  if (error) {
    return <ScreenLoadError title="Servicios" error={error} />
  }

  const subtitle =
    services === undefined
      ? {}
      : { subtitle: `${services.filter((service) => service.is_active).length} activos de ${services.length}` }
  const term = search.trim()
  const shown = (services ?? []).filter(
    (service) => (area === EVERY_AREA || service.area === area) && searchable(service.name).includes(searchable(term)),
  )

  return (
    <>
      <PageHeader title="Servicios" {...subtitle}>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Buscar servicio"
            placeholder="Buscar servicio"
            className="w-72 pl-8"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        {can(me, 'services.create') && (
          <Button
            onClick={() => {
              save.reset()
              setEditing('new')
            }}
          >
            <Plus />
            Nuevo servicio
          </Button>
        )}
      </PageHeader>
      {services !== undefined && (
        <>
          <Tabs value={area} onValueChange={(value) => setArea(value as Area | typeof EVERY_AREA)}>
            <TabsList className="max-w-full overflow-x-auto">
              <TabsTrigger value={EVERY_AREA}>Todos</TabsTrigger>
              {AREAS.map((each) => (
                <TabsTrigger key={each} value={each}>
                  {areaLabel(each)} ({services.filter((service) => service.area === each).length})
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <Card className="-mt-2 py-2">
            <ServicesTable
              services={shown}
              {...(can(me, 'services.update')
                ? {
                    onActiveChange: (service: Service, isActive: boolean) =>
                      switchService.mutate({ service, isActive }),
                    onOpen: (service: Service) => {
                      save.reset()
                      setEditing(service)
                    },
                  }
                : {})}
            />
            {shown.length === 0 && (
              <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                {term === '' ? 'Todavía no hay servicios en esta área.' : `Ningún servicio coincide con “${term}”.`}
              </p>
            )}
          </Card>
        </>
      )}
      <ServiceDialog
        service={editing}
        defaultArea={area === EVERY_AREA ? undefined : area}
        attendedAreas={specialists?.flatMap((specialist) => specialist.areas)}
        onClose={() => setEditing(null)}
        onSubmit={(fields) => save.mutate({ fields, corrected: editing === 'new' ? null : editing })}
        errors={saveErrors}
        formError={saveFailed ? SAVE_FAILED_MESSAGE : undefined}
        isSubmitting={save.isPending}
      />
    </>
  )
}
