import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, IdCard, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { initials } from '@/lib/initials'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import { type Appointment, appointmentsQuery, clinicClock } from '@/modules/agenda/agenda-api'
import { AppointmentStatusBadge } from '@/modules/agenda/appointment-status-badge'
import { useNow } from '@/modules/agenda/use-now'
import { appointmentOfToday } from '@/modules/agenda/today-appointment'
import { ClientDataDialog } from './client-data-dialog'
import { ClientHistoryCard } from './client-history-card'
import { clinicalHistoryQuery } from './clinical-history-api'
import { warnings } from './clinical-history-form'
import { ClientNotesCard } from './client-notes-card'
import { SpecialistInChargeCard } from '@/modules/specialists/specialist-in-charge-card'
import { clientQuery, formatPhone } from './clients-api'
import { ConsentsTab } from './consents-tab'
import { TreatmentSessionsTab } from './treatment-sessions-tab'

function EmptyTab({ children }: { children: string }) {
  return <Card className="px-6 py-10 text-center text-sm text-muted-foreground">{children}</Card>
}

export function ClientFilePage({ clientId }: { clientId: string }) {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const { data: client, error } = useQuery(clientQuery(clientId))
  const seesRecords = can(me, 'records.view')
  const seesAgenda = can(me, 'appointments.view')
  const now = useNow()
  const { data: todayAppointments } = useQuery({
    ...appointmentsQuery(clinicClock(now).date),
    enabled: seesAgenda,
  })
  const {
    data: history,
    isError: historyFailed,
    refetch: retryHistory,
    isFetching: historyLoading,
  } = useQuery({ ...clinicalHistoryQuery(clientId), enabled: seesRecords })
  const [dataOpen, setDataOpen] = useState(false)
  const queryClient = useQueryClient()

  if (error !== null) {
    return <ScreenLoadError title="Pacientes" error={error} />
  }
  if (client === undefined) {
    return null
  }

  const flags = history ? warnings(history.answers) : []

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit font-normal text-muted-foreground">
        <Link to="/pacientes">
          <ChevronLeft />
          Pacientes
        </Link>
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar className="size-11">
            <AvatarFallback className="bg-secondary text-sm font-medium text-secondary-foreground">
              {initials(client.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h1 className="text-page-title">{client.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {[formatPhone(client.phone), client.email].filter((part) => part !== null).join(', ')}
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={() => setDataOpen(true)}>
          <IdCard />
          Datos personales
        </Button>
      </div>
      {seesRecords && client.has_allergies === true && (
        <Alert variant="destructive" className="border-destructive/40 bg-destructive/10">
          <TriangleAlert />
          <AlertTitle>Alergia: {client.allergies}</AlertTitle>
          <AlertDescription>
            {'Avisa a la especialista antes de atender.' +
              (flags.length > 0 ? ` También: ${flags.join(', ').toLowerCase()}.` : '')}
          </AlertDescription>
        </Alert>
      )}
      {seesRecords && client.has_allergies !== true && flags.length > 0 && (
        <Alert className="border-warning bg-warning-soft text-warning">
          <TriangleAlert />
          <AlertTitle>Avisa a la especialista antes de atender</AlertTitle>
          <AlertDescription className="text-warning">{flags.join(', ')}.</AlertDescription>
        </Alert>
      )}
      <Tabs defaultValue="ficha" className="gap-4">
        <TabsList>
          <TabsTrigger value="ficha">Ficha</TabsTrigger>
          {seesRecords && (
            <>
              <TabsTrigger value="sesiones">Sesiones</TabsTrigger>
              <TabsTrigger value="fotos">Fotos</TabsTrigger>
              <TabsTrigger value="consentimientos">Consentimientos</TabsTrigger>
            </>
          )}
        </TabsList>
        <TabsContent value="ficha" className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="grid gap-6">
            {seesRecords && historyFailed && history === undefined ? (
              <Card role="region" aria-labelledby="client-history">
                <CardHeader>
                  <CardTitle id="client-history">Historia clínica</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-between gap-3 text-sm text-destructive">
                  <span role="alert">No pudimos cargar la historia clínica ni sus avisos. Inténtalo de nuevo.</span>
                  <Button size="sm" variant="outline" disabled={historyLoading} onClick={() => void retryHistory()}>
                    Reintentar
                  </Button>
                </CardContent>
              </Card>
            ) : seesRecords ? (
              history !== undefined && (
                <ClientHistoryCard
                  client={client}
                  history={history}
                  canCapture={can(me, 'records.create')}
                  canUpdate={can(me, 'records.create') && can(me, 'records.update')}
                />
              )
            ) : (
              <Card>
                <CardContent className="text-sm text-muted-foreground">
                  Tu rol no incluye el expediente clínico. Pide acceso a administración si lo necesitas.
                </CardContent>
              </Card>
            )}
            {seesRecords && <ClientNotesCard clientId={client.id} canWrite={can(me, 'records.create')} />}
          </div>
          <div className="grid gap-6">
            <SpecialistInChargeCard
              patient={client}
              specialist={client.specialist}
              canChange={can(me, 'clients.update') && me?.role !== 'Especialista'}
            />
            {seesAgenda && (
              <Card role="region" aria-labelledby="client-today" className="gap-4">
                <CardHeader>
                  <CardTitle id="client-today">Cita de hoy</CardTitle>
                </CardHeader>
                <CardContent className="text-sm">
                  {todayAppointments !== undefined && (
                    <TodayAppointment
                      appointment={appointmentOfToday(todayAppointments, client.id)}
                      showsSpecialist={me?.role !== 'Especialista'}
                    />
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
        <TabsContent value="sesiones">
          <TreatmentSessionsTab
            clientId={clientId}
            canRecord={can(me, 'records.create')}
            canCorrect={can(me, 'records.update')}
          />
        </TabsContent>
        <TabsContent value="fotos">
          <EmptyTab>Todavía no hay fotos.</EmptyTab>
        </TabsContent>
        <TabsContent value="consentimientos">
          <ConsentsTab clientId={clientId} canSign={can(me, 'records.create')} />
        </TabsContent>
      </Tabs>
      <ClientDataDialog
        client={dataOpen ? client : null}
        onClose={() => setDataOpen(false)}
        onSaved={(saved) => queryClient.setQueryData(clientQuery(saved.id).queryKey, saved)}
        linksToFile={false}
      />
    </>
  )
}

/** As in the design: the time and its state, then the service and, unless she is the one, who attends her. */
function TodayAppointment({
  appointment,
  showsSpecialist,
}: {
  appointment: Appointment | undefined
  showsSpecialist: boolean
}) {
  if (appointment === undefined) return <p className="text-muted-foreground">No tiene cita hoy.</p>
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between">
        <span className="text-lg font-medium tabular-nums">{appointment.starts_at}</span>
        <AppointmentStatusBadge status={appointment.status} />
      </div>
      <div>
        {appointment.service_name}
        {showsSpecialist && <div className="text-muted-foreground">{appointment.specialist_name}</div>}
      </div>
    </div>
  )
}
