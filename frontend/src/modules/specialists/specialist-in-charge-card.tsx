import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Plus, Repeat } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { UserIdentity } from '@/components/user-identity'
import { areasPhrase } from './areas'
import { ChangeSpecialistDialog } from './change-specialist-dialog'
import { SpecialistChangeHistory } from './specialist-change-history'
import { specialistChangesQuery, specialistsQuery } from './specialists-api'

type SpecialistInChargeCardProps = {
  patient: { id: string; name: string }
  specialist: { id: string; name: string } | null
  /** Staff who can update patients assign them; a specialist never moves her own patients. */
  canChange: boolean
}

export function SpecialistInChargeCard({ patient, specialist, canChange }: SpecialistInChargeCardProps) {
  const [changing, setChanging] = useState(false)
  const { data: changes = [] } = useQuery(specialistChangesQuery(patient.id))
  const { data: specialists } = useQuery({ ...specialistsQuery, enabled: specialist !== null })
  const profile = specialists?.find((each) => each.id === specialist?.id)

  return (
    <Card role="region" aria-labelledby="client-specialist" className="gap-4">
      <CardHeader>
        <CardTitle id="client-specialist">Especialista a cargo</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        {specialist === null ? (
          <p className="text-muted-foreground">
            Todavía no tiene. Mientras tanto, solo ve su expediente quien lo atienda, durante la cita.
          </p>
        ) : (
          <UserIdentity
            name={specialist.name}
            detail={profile === undefined ? '' : `${areasPhrase(profile.areas)}, ${profile.room}`}
          />
        )}
        {canChange && (
          <div>
            <Button
              type="button"
              size="sm"
              variant={specialist === null ? 'default' : 'outline'}
              onClick={() => setChanging(true)}
            >
              {specialist === null ? <Plus /> : <Repeat />}
              {specialist === null ? 'Asignar especialista' : 'Cambiar especialista'}
            </Button>
          </div>
        )}
        {changes.length > 0 && <SpecialistChangeHistory changes={changes} />}
      </CardContent>
      <ChangeSpecialistDialog
        patient={changing ? { ...patient, specialist } : null}
        onClose={() => setChanging(false)}
      />
    </Card>
  )
}
