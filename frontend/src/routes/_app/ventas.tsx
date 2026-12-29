import { createFileRoute } from '@tanstack/react-router'
import { SalesPage } from '@/modules/sales/sales-page'

export const Route = createFileRoute('/_app/ventas')({
  component: SalesPage,
})
