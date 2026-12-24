import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ClipboardList, PencilLine, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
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
import { validationErrors } from '@/lib/validation-errors'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import {
  type Client,
  formatPhone,
  formatShortDate,
  hasAllergies,
  MARITAL_STATUS_LABELS,
  type NewClient,
  updateClient,
} from './clients-api'
import { ClientForm, type NewClientErrors } from './new-client-dialog'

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
  /** Receives the client as the server saved it, so the dialog shows the corrected data. */
  onSaved: (client: Client) => void
}

function editableData({ id: _id, age: _age, registered_on: _registeredOn, ...data }: Client): NewClient {
  return data
}

export function ClientDataDialog({ client, onClose, linksToFile, onSaved }: ClientDataDialogProps) {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [editing, setEditing] = useState(false)
  const seesRecords = can(me, 'records.view')

  const save = useMutation({
    mutationFn: ({ id, data }: { id: string; data: NewClient }) => updateClient(id, data),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['clients'] })
      void queryClient.invalidateQueries({ queryKey: ['client', saved.id], exact: true })
      onSaved(saved)
      setEditing(false)
      notify('Datos actualizados')
    },
  })
  const errors: NewClientErrors = validationErrors(save.error)
  const failed = save.error !== null && Object.keys(errors).length === 0

  function close() {
    setEditing(false)
    save.reset()
    onClose()
  }

  return (
    <Dialog open={client !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent
        className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-xl"
        onInteractOutside={(event) => editing && event.preventDefault()}
      >
        {client !== null && editing && (
          <>
            <DialogHeader>
              <DialogTitle>Editar datos personales</DialogTitle>
              <DialogDescription>Los cambios también se ven en su expediente y en sus citas.</DialogDescription>
            </DialogHeader>
            <ClientForm
              initial={editableData(client)}
              submitLabel="Guardar cambios"
              onCancel={() => {
                save.reset()
                setEditing(false)
              }}
              onSubmit={(data) => save.mutate({ id: client.id, data })}
              errors={errors}
              formError={failed ? 'No pudimos guardar los cambios. Inténtalo de nuevo.' : undefined}
              isSubmitting={save.isPending}
            />
          </>
        )}
        {client !== null && !editing && (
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
            <DialogFooter>
              {seesRecords && linksToFile && (
                <Button asChild variant="outline">
                  <Link to="/clientes/$clientId" params={{ clientId: client.id }} onClick={close}>
                    <ClipboardList />
                    Abrir expediente
                  </Link>
                </Button>
              )}
              {can(me, 'clients.update') && (
                <Button type="button" onClick={() => setEditing(true)}>
                  <PencilLine />
                  Editar datos
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
