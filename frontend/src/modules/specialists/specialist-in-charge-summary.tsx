import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { movedOn, specialistChangesQuery } from './specialists-api'

type SpecialistInChargeSummaryProps = {
  patient: { id: string; specialist: { id: string; name: string } | null }
}

/** Who has the patient in her charge and the last change, under the personal data. */
export function SpecialistInChargeSummary({ patient }: SpecialistInChargeSummaryProps) {
  const labelId = useId()
  const { data: changes = [] } = useQuery(specialistChangesQuery(patient.id))
  const last = changes[0]

  return (
    <div role="group" aria-labelledby={labelId} className="border-t pt-4 text-sm">
      <div id={labelId} className="text-muted-foreground">
        Especialista a cargo
      </div>
      <div className={patient.specialist === null ? 'mt-0.5 text-muted-foreground' : 'mt-0.5 font-medium'}>
        {patient.specialist?.name ?? 'Sin asignar'}
      </div>
      {last !== undefined && (
        <div className="mt-0.5 text-xs text-muted-foreground">
          Último cambio: {movedOn(last.moved_at)}, {last.moved_by_name}
        </div>
      )}
    </div>
  )
}
