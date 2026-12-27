import { Badge } from '@/components/ui/badge'
import { AREAS, type Area, areaLabel } from './areas'

const AREA_BADGES = { facial: 'secondary', injectable: 'lavender', body: 'sand' } as const

export function AreaBadges({ areas }: { areas: readonly Area[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {AREAS.filter((area) => areas.includes(area)).map((area) => (
        <Badge key={area} variant={AREA_BADGES[area]}>
          {areaLabel(area)}
        </Badge>
      ))}
    </span>
  )
}
