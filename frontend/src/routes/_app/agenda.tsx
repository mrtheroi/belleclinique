import { createFileRoute } from '@tanstack/react-router'
import { AgendaPage } from '@/modules/agenda/agenda-page'

export const Route = createFileRoute('/_app/agenda')({
  component: AgendaPage,
})
