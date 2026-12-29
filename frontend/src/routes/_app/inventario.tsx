import { createFileRoute } from '@tanstack/react-router'
import { InventoryPage } from '@/modules/inventory/inventory-page'

export const Route = createFileRoute('/_app/inventario')({
  component: InventoryPage,
})
