import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Info } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { UserIdentity } from '@/components/user-identity'
import { cn } from '@/lib/utils'
import { validationErrors } from '@/lib/validation-errors'
import { areasPhrase } from './areas'
import { moveClient, specialistsQuery } from './specialists-api'

const NOBODY = 'nobody'

type Patient = { id: string; name: string; specialist: { id: string; name: string } | null }

type ChangeSpecialistDialogProps = {
  patient: Patient | null
  onClose: () => void
}

export function ChangeSpecialistDialog({ patient, onClose }: ChangeSpecialistDialogProps) {
  return (
    <Dialog open={patient !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
        {patient !== null && <ChangeSpecialistForm patient={patient} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

function ChangeSpecialistForm({ patient, onClose }: { patient: Patient; onClose: () => void }) {
  const { data: specialists = [] } = useQuery(specialistsQuery)
  const [choice, setChoice] = useState('')
  const queryClient = useQueryClient()
  const notify = useNotify()
  const current = patient.specialist
  const chosen = specialists.find((specialist) => specialist.id === choice)
  const others = specialists.filter((specialist) => specialist.id !== current?.id)
  // Only «Dejar sin especialista a cargo» sends nobody; a specialist gone from the list sends nothing.
  const leavesNobody = choice === NOBODY

  const move = useMutation({
    mutationFn: (to: { id: string; name: string } | null) => moveClient(patient.id, to?.id ?? null),
    onSuccess: (_moved, to) => {
      void queryClient.invalidateQueries({ queryKey: ['client', patient.id] })
      void queryClient.invalidateQueries({ queryKey: ['clients'] })
      void queryClient.invalidateQueries({ queryKey: specialistsQuery.queryKey })
      onClose()
      notify(
        to === null
          ? `${patient.name} quedó sin especialista a cargo`
          : `${patient.name} ahora está a cargo de ${to.name}`,
      )
    },
  })

  const rejection =
    move.error === null
      ? undefined
      : (validationErrors(move.error).specialist_id ?? 'No pudimos cambiar la especialista. Inténtalo de nuevo.')
  const title = current === null ? 'Asignar especialista' : 'Cambiar especialista'
  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{patient.name} solo puede tener una especialista a cargo a la vez.</DialogDescription>
      </DialogHeader>
      <RadioGroup
        aria-label="Especialista a cargo"
        value={choice}
        onValueChange={setChoice}
        disabled={move.isPending}
        className="grid gap-2"
      >
        {specialists.map((specialist) => {
          const inCharge = specialist.id === current?.id
          return (
            <Option key={specialist.id} value={specialist.id} chosen={choice === specialist.id} disabled={inCharge}>
              <UserIdentity name={specialist.name} detail={`${areasPhrase(specialist.areas)}, ${specialist.room}`} />
              <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                {inCharge
                  ? 'A cargo ahora'
                  : `${specialist.patients} ${specialist.patients === 1 ? 'paciente' : 'pacientes'}`}
              </span>
            </Option>
          )
        })}
        {current !== null && (
          <Option value={NOBODY} chosen={choice === NOBODY}>
            Dejar sin especialista a cargo
          </Option>
        )}
      </RadioGroup>
      {others.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No hay otra especialista. Para agregar una, márcala en Usuarios.
        </p>
      )}
      {choice !== '' && (
        <div className="flex gap-3 rounded-md bg-muted px-3 py-2.5 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="grid gap-1">
            {chosen !== undefined && (
              <p>{chosen.name} verá todo su historial: historia clínica, sesiones, fotos y notas.</p>
            )}
            {current !== null && <p>{current.name} dejará de verlo.</p>}
          </div>
        </div>
      )}
      {rejection !== undefined && (
        <p role="alert" className="text-sm text-destructive">
          {rejection}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          type="button"
          disabled={(!leavesNobody && chosen === undefined) || move.isPending}
          onClick={() => (leavesNobody ? move.mutate(null) : chosen !== undefined && move.mutate(chosen))}
        >
          {current === null
            ? 'Asignar especialista'
            : choice === NOBODY
              ? 'Dejar sin especialista'
              : 'Cambiar especialista'}
        </Button>
      </DialogFooter>
    </>
  )
}

function Option({
  value,
  chosen,
  disabled = false,
  children,
}: {
  value: string
  chosen: boolean
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <label
      className={cn(
        'flex items-center gap-3 rounded-md border border-input px-3 py-2.5 text-sm',
        disabled ? 'border-border bg-muted' : 'cursor-pointer',
        chosen && 'border-primary bg-secondary',
      )}
    >
      <RadioGroupItem value={value} disabled={disabled} />
      {children}
    </label>
  )
}
