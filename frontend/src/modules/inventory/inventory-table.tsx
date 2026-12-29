import { ArrowDownUp, CircleCheck, CircleX, Clock, type LucideIcon, TriangleAlert } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatShortDate } from '@/modules/clients/clients-api'
import { type InventoryItem, ITEM_TYPE_LABELS } from './inventory-api'
import { type ItemStatus, statusOf } from './item-status'

const STATUS: Record<ItemStatus, { label: string; variant: ComponentProps<typeof Badge>['variant']; icon: LucideIcon }> =
  {
    out: { label: 'Agotado', variant: 'destructive', icon: CircleX },
    low: { label: 'Bajo mínimo', variant: 'danger', icon: TriangleAlert },
    expiring: { label: 'Por caducar', variant: 'warning', icon: Clock },
    available: { label: 'Disponible', variant: 'success', icon: CircleCheck },
  }

type InventoryTableProps = {
  items: InventoryItem[]
  /** Today on the clinic's calendar. */
  today: string
  /** Left out for who cannot change the inventory. */
  onEdit?: ((item: InventoryItem) => void) | undefined
  onMove?: ((item: InventoryItem) => void) | undefined
}

export function InventoryTable({ items, today, onEdit, onMove }: InventoryTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-6">Artículo</TableHead>
          <TableHead>Tipo</TableHead>
          <TableHead>Lote</TableHead>
          <TableHead>Caducidad</TableHead>
          <TableHead className="text-right">Existencia</TableHead>
          <TableHead className="text-right">Mínimo</TableHead>
          <TableHead>Estado</TableHead>
          {onMove !== undefined && (
            <TableHead className="pr-6">
              <span className="sr-only">Acción</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => {
          const { label, variant, icon: Icon } = STATUS[statusOf(item, today)]
          return (
            <TableRow key={item.id}>
              <TableCell className="pl-6 font-medium">
                {onEdit === undefined ? (
                  item.name
                ) : (
                  <button type="button" className="rounded-md text-primary hover:underline" onClick={() => onEdit(item)}>
                    {item.name}
                  </button>
                )}
              </TableCell>
              <TableCell>{ITEM_TYPE_LABELS[item.type]}</TableCell>
              <TableCell className="tabular-nums">
                {item.lots.length === 0
                  ? 'Sin lote'
                  : item.lots.map(({ id, lot, quantity }) => (
                      <div key={id}>
                        {lot ?? 'Sin lote'}
                        {item.lots.length > 1 && ` (${quantity})`}
                      </div>
                    ))}
              </TableCell>
              <TableCell className="tabular-nums">
                {item.lots.length === 0
                  ? 'No aplica'
                  : item.lots.map(({ id, expires_on }) => (
                      <div key={id}>
                        {expires_on === null ? (
                          'No aplica'
                        ) : expires_on < today ? (
                          <span className="text-destructive">Caducó el {formatShortDate(expires_on)}</span>
                        ) : (
                          formatShortDate(expires_on)
                        )}
                      </div>
                    ))}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                <span className="font-semibold">{item.stock}</span>{' '}
                <span className="text-muted-foreground">{item.unit}</span>
              </TableCell>
              <TableCell className="text-right tabular-nums">{item.minimum}</TableCell>
              <TableCell>
                <Badge variant={variant}>
                  <Icon />
                  {label}
                </Badge>
              </TableCell>
              {onMove !== undefined && (
                <TableCell className="py-1! pr-6 text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-primary"
                    aria-label={`Registrar movimiento de ${item.name}`}
                    onClick={() => onMove(item)}
                  >
                    <ArrowDownUp />
                    Movimiento
                  </Button>
                </TableCell>
              )}
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
