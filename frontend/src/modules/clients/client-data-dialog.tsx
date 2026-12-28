import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ClipboardList, ClipboardPlus, PencilLine, TriangleAlert } from 'lucide-react'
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
import { cn } from '@/lib/utils'
import { validationErrors } from '@/lib/validation-errors'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import {
  type Client,
  formatPhone,
  formatShortDate,
  maritalStatusLabel,
  type NewClient,
  SEX_LABELS,
  updateClient,
} from './clients-api'
import { clinicalHistoryQuery } from './clinical-history-api'
import { ClientForm, type NewClientErrors } from './new-client-dialog'
import { SpecialistInChargeSummary } from '@/modules/specialists/specialist-in-charge-summary'

function personalData(client: Client): [string, string | null][] {
  return [
    ['Sexo', client.sex === null ? null : SEX_LABELS[client.sex]],
    ['Teléfono', formatPhone(client.phone)],
    ['Correo', client.email],
    [
      'Edad y nacimiento',
      client.birth_date === null ? null : `${client.age} años, ${formatShortDate(client.birth_date)}`,
    ],
    ['Estado civil', client.marital_status === null ? null : maritalStatusLabel(client.marital_status, client.sex)],
    ['Profesión', client.occupation],
    ['Lengua', client.language],
    ['Religión', client.religion],
    ['Domicilio', client.address],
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

/** The client as the form holds it: what is not filled in yet is blank. */
function editableData(client: Client): NewClient {
  return {
    name: client.name,
    sex: client.sex ?? '',
    phone: client.phone,
    email: client.email ?? '',
    birth_date: client.birth_date ?? '',
    marital_status: client.marital_status ?? '',
    occupation: client.occupation ?? '',
    language: client.language ?? '',
    religion: client.religion ?? '',
    address: client.address ?? '',
    has_allergies: client.has_allergies ?? null,
    allergies: client.allergies ?? '',
  }
}

export function ClientDataDialog({ client, onClose, linksToFile, onSaved }: ClientDataDialogProps) {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [editing, setEditing] = useState(false)
  const seesRecords = can(me, 'records.view')
  const { data: history } = useQuery({
    ...clinicalHistoryQuery(client?.id ?? ''),
    enabled: client !== null && seesRecords && linksToFile,
  })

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
    // While a save is on its way the dialog stays: its answer belongs to this client and this edit.
    <Dialog open={client !== null} onOpenChange={(open) => !open && !save.isPending && close()}>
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
              asksAllergies={seesRecords}
              formError={failed ? 'No pudimos guardar los cambios. Inténtalo de nuevo.' : undefined}
              isSubmitting={save.isPending}
            />
          </>
        )}
        {client !== null && !editing && (
          <>
            <DialogHeader>
              <DialogTitle>Datos personales</DialogTitle>
              <DialogDescription>Revísalos con el paciente en cada visita.</DialogDescription>
            </DialogHeader>
            <div className="flex min-w-0 items-center gap-3">
              <Avatar className="size-10">
                <AvatarFallback className="bg-secondary text-sm font-medium text-secondary-foreground">
                  {initials(client.name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="truncate text-base font-medium">{client.name}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {client.visits_count === 1 ? '1 visita' : `${client.visits_count} visitas`}
                </div>
              </div>
            </div>
            {seesRecords &&
              (client.has_allergies === true ? (
                <p className="flex items-center gap-2 rounded-md bg-destructive-soft px-3 py-2 text-sm font-medium text-destructive">
                  <TriangleAlert className="size-4 shrink-0" />
                  Alergia: {client.allergies}
                </p>
              ) : (
                <p className="rounded-md bg-muted px-3 py-2 text-sm">
                  {client.has_allergies === false ? 'Sin alergias' : 'Falta preguntar por alergias'}
                </p>
              ))}
            <dl className="grid gap-x-8 gap-y-4 border-t pt-4 text-sm sm:grid-cols-2">
              {personalData(client).map(([term, value]) => (
                <div key={term} className="min-w-0">
                  <dt className="text-muted-foreground">{term}</dt>
                  <dd className={cn('mt-0.5 break-words', value === null ? 'text-muted-foreground' : 'font-medium')}>
                    {value ?? 'Sin registrar'}
                  </dd>
                </div>
              ))}
            </dl>
            <SpecialistInChargeSummary patient={client} />
            <DialogFooter>
              {can(me, 'clients.update') && (
                <Button type="button" variant="outline" onClick={() => setEditing(true)}>
                  <PencilLine />
                  Editar datos
                </Button>
              )}
              {seesRecords &&
                linksToFile &&
                history !== undefined &&
                (history?.status !== 'complete' && can(me, 'records.create') ? (
                  <Button asChild>
                    <Link to="/pacientes/$clientId/historia" params={{ clientId: client.id }} onClick={close}>
                      <ClipboardPlus />
                      {history === null ? 'Capturar' : 'Continuar'} historia clínica
                    </Link>
                  </Button>
                ) : (
                  <Button asChild>
                    <Link to="/pacientes/$clientId" params={{ clientId: client.id }} onClick={close}>
                      <ClipboardList />
                      Abrir expediente
                    </Link>
                  </Button>
                ))}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
