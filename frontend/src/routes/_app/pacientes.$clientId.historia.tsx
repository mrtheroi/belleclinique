import { createFileRoute } from '@tanstack/react-router'
import { ClinicalHistoryPage } from '@/modules/clients/clinical-history-page'

export const Route = createFileRoute('/_app/pacientes/$clientId/historia')({
  component: function ClinicalHistoryRoute() {
    const { clientId } = Route.useParams()
    return <ClinicalHistoryPage clientId={clientId} />
  },
})
