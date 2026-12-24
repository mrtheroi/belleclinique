import { createFileRoute } from '@tanstack/react-router'
import { ClientsPage } from '@/modules/clients/clients-page'

export const Route = createFileRoute('/_app/clientes/')({
  component: ClientsPage,
})
