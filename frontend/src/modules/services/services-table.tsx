import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AreaBadge } from '@/modules/specialists/area-badges'
import { type Service, formatPrice } from './services-api'

type ServicesTableProps = {
  services: Service[]
  /** Given to whoever can edit services: switching one off or on. */
  onActiveChange?: (service: Service, isActive: boolean) => void
}

export function ServicesTable({ services, onActiveChange }: ServicesTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Servicio</TableHead>
          <TableHead>Área</TableHead>
          <TableHead className="text-right">Duración</TableHead>
          <TableHead className="text-right">Precio</TableHead>
          <TableHead className="w-40 pl-10!">Estado</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {services.map((service) => (
          <TableRow key={service.id} className={service.is_active ? '' : 'text-muted-foreground'}>
            <TableCell>
              <span className="font-medium">{service.name}</span>
            </TableCell>
            <TableCell>
              <AreaBadge area={service.area} muted={!service.is_active} />
            </TableCell>
            <TableCell className="text-right tabular-nums">{service.duration_minutes} min</TableCell>
            <TableCell className="text-right tabular-nums">{formatPrice(service.price)}</TableCell>
            <TableCell className="pl-10!">
              {onActiveChange === undefined ? (
                service.is_active ? (
                  'Activo'
                ) : (
                  'Inactivo'
                )
              ) : (
                <label className="flex w-fit items-center gap-2">
                  <Switch
                    aria-label={`${service.name} activo`}
                    checked={service.is_active}
                    onCheckedChange={(checked) => onActiveChange(service, checked)}
                  />
                  {service.is_active ? 'Activo' : 'Inactivo'}
                </label>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
