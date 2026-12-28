import { createFileRoute } from '@tanstack/react-router'
import { RecordsPage } from '@/modules/clients/records-page'

export const Route = createFileRoute('/_app/expedientes')({
  component: RecordsPage,
})
