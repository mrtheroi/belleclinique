import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { clientQuery } from './clients-api'

/** Where the rest of the clinical history will be filled in; it arrives in its own feature. */
export function ClinicalHistoryPage({ clientId }: { clientId: string }) {
  const { data: client } = useQuery(clientQuery(clientId))

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
        <Link to="/clientes/$clientId" params={{ clientId }}>
          <ArrowLeft />
          {client?.name ?? 'Ficha'}
        </Link>
      </Button>
      <PageHeader title="Historia clínica" />
      <Card className="px-6 py-10 text-center text-sm text-muted-foreground">
        Aquí se llenarán los antecedentes, ginecobstétricos y el motivo de consulta. Lo armamos en el siguiente paso.
      </Card>
    </>
  )
}
