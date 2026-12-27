import { createFileRoute } from '@tanstack/react-router'
import { ServicesPage } from '@/modules/services/services-page'

export const Route = createFileRoute('/_app/servicios')({
  component: ServicesPage,
})
