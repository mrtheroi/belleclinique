import { TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { Client } from './clients-api'

/** What she is allergic to, «Ninguna», or that nobody has asked yet. */
export function AllergiesCell({ client }: { client: Client }) {
  return client.has_allergies === true ? (
    <Badge variant="danger">
      <TriangleAlert />
      {client.allergies}
    </Badge>
  ) : (
    <span className="text-muted-foreground">{client.has_allergies === false ? 'Ninguna' : 'Sin preguntar'}</span>
  )
}
