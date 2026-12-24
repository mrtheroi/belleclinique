import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ClipboardPlus, TriangleAlert } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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

export function ClientFilePage({ clientId }: { clientId: string }) {
  const { data: client, error } = useQuery(clientQuery(clientId))

  if (error !== null) {
    return <ScreenLoadError title="Clientes" error={error} />
  }
  if (client === undefined) {
    return null
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
        <Link to="/clientes">
          <ArrowLeft />
          Clientes
        </Link>
      </Button>
      <PageHeader title={client.name} subtitle={`${formatPhone(client.phone)} · ${client.email}`}>
        <Button asChild>
          <Link to="/clientes/$clientId/historia" params={{ clientId: client.id }}>
            <ClipboardPlus />
            Llenar historia clínica
          </Link>
        </Button>
      </PageHeader>
      {hasAllergies(client.allergies) && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>Alergia: {client.allergies}</AlertTitle>
          <AlertDescription>Avisa a la especialista antes de atender.</AlertDescription>
        </Alert>
      )}
      <Card role="region" aria-labelledby="client-personal-data">
        <CardHeader>
          <CardTitle id="client-personal-data">Datos personales</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {personalData(client).map(([term, value]) => (
              <div key={term}>
                <dt className="text-xs text-muted-foreground">{term}</dt>
                <dd className="text-sm font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </>
  )
}
