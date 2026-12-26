import { createFileRoute } from '@tanstack/react-router'
import { ClientFilePage } from '@/modules/clients/client-file-page'

export const Route = createFileRoute('/_app/pacientes/$clientId/')({
  component: function ClientFileRoute() {
    const { clientId } = Route.useParams()
    return <ClientFilePage clientId={clientId} />
  },
})
