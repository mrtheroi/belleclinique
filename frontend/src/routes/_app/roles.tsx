import { createFileRoute } from '@tanstack/react-router'
import { ModulePlaceholder } from '@/modules/shell/module-placeholder'

export const Route = createFileRoute('/_app/roles')({
  component: () => <ModulePlaceholder title="Roles y permisos" />,
})
