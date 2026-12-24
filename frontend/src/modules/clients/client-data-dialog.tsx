import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ClipboardList, TriangleAlert } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { initials } from '@/lib/initials'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import { type Client, formatPhone, formatShortDate, hasAllergies, MARITAL_STATUS_LABELS } from './clients-api'

function personalData(client: Client): [string, string][] {
  return [
    ['Teléfono', formatPhone(client.phone)],
    ['Correo', client.email],
    ['Fecha de nacimiento', `${formatShortDate(client.birth_date)}, ${client.age} años`],
    ['Estado civil', MARITAL_STATUS_LABELS[client.marital_status]],
    ['Profesión', client.occupation],
    ['Lengua', client.language],
    ['Religión', client.religion],
    ['Domicilio', client.address],
    // Visits come from the Agenda module, which does not exist yet: nobody has any.
    ['Última visita', 'Primera visita'],
  ]
}

type ClientDataDialogProps = {
  client: Client | null
  onClose: () => void
  /** Whether to offer «Abrir expediente»: not when the file is already open behind the dialog. */
  linksToFile: boolean
}

export function ClientDataDialog({ client, onClose, linksToFile }: ClientDataDialogProps) {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const seesRecords = can(me, 'records.view')

  return (
    <Dialog open={client !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-xl">
        {client !== null && (
          <>
            <DialogHeader>
              <DialogTitle>Datos personales</DialogTitle>
              <DialogDescription>Revísalos con el cliente en cada visita.</DialogDescription>
            </DialogHeader>
            <div className="flex min-w-0 items-center gap-3">
              <Avatar className="size-10">
                <AvatarFallback className="bg-secondary text-sm font-medium text-secondary-foreground">
                  {initials(client.name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="truncate text-base font-medium">{client.name}</div>
                <div className="truncate text-xs text-muted-foreground">0 visitas</div>
              </div>
            </div>
            {seesRecords && hasAllergies(client.allergies) && (
              <p className="flex items-center gap-2 rounded-md bg-destructive-soft px-3 py-2 text-sm font-medium text-destructive">
                <TriangleAlert className="size-4 shrink-0" />
                Alergia: {client.allergies}
              </p>
            )}
            <dl className="grid gap-x-8 gap-y-4 border-t pt-4 text-sm sm:grid-cols-2">
              {personalData(client).map(([term, value]) => (
                <div key={term} className="min-w-0">
                  <dt className="text-muted-foreground">{term}</dt>
                  <dd className="mt-0.5 font-medium break-words">{value}</dd>
                </div>
              ))}
            </dl>
            {seesRecords && linksToFile && (
              <DialogFooter>
                <Button asChild variant="outline">
                  <Link to="/clientes/$clientId" params={{ clientId: client.id }} onClick={onClose}>
                    <ClipboardList />
                    Abrir expediente
                  </Link>
                </Button>
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
