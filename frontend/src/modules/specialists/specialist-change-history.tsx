import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { movedOn, type SpecialistChange } from './specialists-api'

const SHOWN_AT_FIRST = 3

export function SpecialistChangeHistory({ changes }: { changes: SpecialistChange[] }) {
  const [showsAll, setShowsAll] = useState(false)
  const shown = showsAll ? changes : changes.slice(0, SHOWN_AT_FIRST)

  return (
    <div className="border-t pt-4">
      <h3 className="mb-3 text-sm font-medium">Historial de cambios</h3>
      <ol className="grid gap-4">
        {shown.map((change) => (
          <li
            key={change.id}
            className="relative pl-5 text-sm before:absolute before:top-1.5 before:left-0 before:size-2 before:rounded-full before:bg-primary not-last:after:absolute not-last:after:top-4 not-last:after:-bottom-4 not-last:after:left-[3px] not-last:after:w-px not-last:after:bg-border"
          >
            <div className="flex flex-wrap items-center gap-x-1.5 font-medium">
              {change.from_name !== null && change.to_name !== null ? (
                <>
                  {change.from_name}
                  <ArrowRight className="size-3.5 text-muted-foreground" aria-label="a" />
                  {change.to_name}
                </>
              ) : change.to_name !== null ? (
                `Se asignó a ${change.to_name}`
              ) : (
                `Se quitó a ${change.from_name ?? ''}`
              )}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {movedOn(change.moved_at)}, {change.moved_by_name}
            </div>
          </li>
        ))}
      </ol>
      {changes.length > SHOWN_AT_FIRST && !showsAll && (
        <Button variant="link" size="sm" className="mt-3 h-auto p-0" onClick={() => setShowsAll(true)}>
          Ver los {changes.length} cambios
        </Button>
      )}
    </div>
  )
}
