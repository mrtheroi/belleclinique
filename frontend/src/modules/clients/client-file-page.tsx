import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ClipboardPlus, TriangleAlert } from 'lucide-react'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { initials } from '@/lib/initials'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import { ClientNotesCard } from './client-notes-card'
import { type Client, clientQuery, formatDate, formatPhone, hasAllergies } from './clients-api'

const MARITAL_STATUS_LABELS: Record<Client['marital_status'], string> = { single: 'Soltero(a)', married: 'Casado(a)' }

function personalData(client: Client): [string, string][] {
  return [
    ['Edad', `${client.age} años (${formatDate(client.birth_date)})`],
    ['Estado civil', MARITAL_STATUS_LABELS[client.marital_status]],
    ['Profesión', client.occupation],
    ['Lengua', client.language],
    ['Religión', client.religion],
    ['Domicilio', client.address],
    ['Alergias', client.allergies],
    ['Teléfono', formatPhone(client.phone)],
    ['Correo', client.email],
    ['Fecha de registro', formatDate(client.registered_on)],
  ]
}

function EmptyTab({ children }: { children: string }) {
  return <Card className="px-6 py-10 text-center text-sm text-muted-foreground">{children}</Card>
}

export function ClientFilePage({ clientId }: { clientId: string }) {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const { data: client, error } = useQuery(clientQuery(clientId))

  if (error !== null) {
    return <ScreenLoadError title="Clientes" error={error} />
  }
  if (client === undefined) {
    return null
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit font-normal text-muted-foreground">
        <Link to="/clientes">
          <ChevronLeft />
          Clientes
        </Link>
      </Button>
      <div className="flex items-center gap-4">
        <Avatar className="size-11">
          <AvatarFallback className="bg-secondary text-sm font-medium text-secondary-foreground">
            {initials(client.name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h1 className="text-page-title">{client.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{`${formatPhone(client.phone)}, ${client.email}`}</p>
        </div>
      </div>
      {hasAllergies(client.allergies) && (
        <Alert variant="destructive" className="border-destructive/40 bg-destructive/10">
          <TriangleAlert />
          <AlertTitle>Alergia: {client.allergies}</AlertTitle>
          <AlertDescription>Avisa a la especialista antes de atender.</AlertDescription>
        </Alert>
      )}
      <Tabs defaultValue="ficha" className="gap-4">
        <TabsList>
          <TabsTrigger value="ficha">Ficha</TabsTrigger>
          <TabsTrigger value="sesiones">Sesiones</TabsTrigger>
          <TabsTrigger value="fotos">Fotos</TabsTrigger>
          <TabsTrigger value="consentimientos">Consentimientos</TabsTrigger>
        </TabsList>
        <TabsContent value="ficha" className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="grid gap-4">
            <Card role="region" aria-labelledby="client-history">
              <CardHeader>
                <CardTitle id="client-history">Historia clínica</CardTitle>
                <CardDescription>Todavía no se captura</CardDescription>
                <CardAction>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/clientes/$clientId/historia" params={{ clientId: client.id }}>
                      <ClipboardPlus />
                      Llenar historia clínica
                    </Link>
                  </Button>
                </CardAction>
              </CardHeader>
            </Card>
            {can(me, 'records.view') && <ClientNotesCard clientId={client.id} canWrite={can(me, 'records.create')} />}
          </div>
          <Card role="region" aria-labelledby="client-personal-data">
            <CardHeader>
              <CardTitle id="client-personal-data">Datos personales</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4">
                {personalData(client).map(([term, value]) => (
                  <div key={term}>
                    <dt className="text-xs text-muted-foreground">{term}</dt>
                    <dd className="text-sm font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="sesiones">
          <EmptyTab>Todavía no hay sesiones registradas.</EmptyTab>
        </TabsContent>
        <TabsContent value="fotos">
          <EmptyTab>Todavía no hay fotos.</EmptyTab>
        </TabsContent>
        <TabsContent value="consentimientos">
          <EmptyTab>Todavía no hay consentimientos firmados.</EmptyTab>
        </TabsContent>
      </Tabs>
    </>
  )
}
