import { createFileRoute } from '@tanstack/react-router'
import { ModulePlaceholder } from '@/modules/shell/module-placeholder'

export const Route = createFileRoute('/_app/agenda')({
  component: () => <ModulePlaceholder title="Agenda" />,
})
