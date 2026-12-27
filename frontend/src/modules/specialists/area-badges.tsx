import { Badge } from '@/components/ui/badge'
import { AREAS, type Area, areaLabel, areaName } from './areas'

const AREA_BADGES = { facial: 'secondary', injectable: 'lavender', body: 'sand' } as const

/** «Facial»: the area of one service, greyed out when the service is off. */
export function AreaBadge({ area, muted = false }: { area: Area; muted?: boolean }) {
  return <Badge variant={muted ? 'muted' : AREA_BADGES[area]}>{areaName(area)}</Badge>
}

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
