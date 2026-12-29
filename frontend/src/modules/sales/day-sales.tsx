import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { formatPrice } from '@/modules/services/services-api'
import { addUp, formatTime, PAYMENT_METHOD_LABELS, type Sale } from './sales-api'

type DaySalesProps = {
  sales: Sale[]
  /** The register whose sales can still be cancelled; left out when this person cannot, or none is open. */
  cancellableRegisterId?: string | undefined
  onCancel: (sale: Sale) => void
}

/** «Ventas de hoy». A cancelled sale stays, but does not count in the total. */
export function DaySales({ sales, cancellableRegisterId, onCancel }: DaySalesProps) {
  return (
    <Card className={cn('gap-3 max-lg:order-2', sales.length > 0 && 'pb-2')}>
      <CardHeader>
        <CardTitle>Ventas de hoy</CardTitle>
      </CardHeader>
      {sales.length === 0 ? (
        <p className="px-6 py-8 text-center text-sm text-muted-foreground">
          Todavía no hay ventas hoy. La primera que cobres aparecerá aquí.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Folio</TableHead>
              <TableHead>Paciente</TableHead>
              <TableHead>Pago</TableHead>
              <TableHead className="pr-6 text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sales.map((sale) => (
              <SaleRow
                key={sale.id}
                sale={sale}
                onCancel={sale.register_id === cancellableRegisterId ? () => onCancel(sale) : undefined}
              />
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={3} className="pl-6">
                Total del día
              </TableCell>
              <TableCell className="pr-6 text-right tabular-nums">
                {formatPrice(addUp(sales.filter((sale) => sale.cancellation === null).map((sale) => sale.total)))}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      )}
    </Card>
  )
}

function SaleRow({ sale, onCancel }: { sale: Sale; onCancel: (() => void) | undefined }) {
  const { cancellation } = sale
  return (
    <TableRow className={cn(cancellation !== null && 'text-muted-foreground')}>
      <TableCell className="pl-6 align-top tabular-nums">
        {sale.folio}
        <div className="text-xs text-muted-foreground">{formatTime(sale.sold_at)}</div>
      </TableCell>
      <TableCell className="max-w-64 align-top">
        <div className="flex flex-wrap items-center gap-2 font-medium">
          {sale.client_name}
          {cancellation !== null && <Badge variant="muted">Cancelada</Badge>}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {sale.lines.map(({ name, quantity }) => (quantity > 1 ? `${name} (${quantity})` : name)).join(', ')}
        </div>
        {cancellation !== null && (
          <p className="mt-1.5 text-xs break-words whitespace-normal">
            {`Canceló ${cancellation.by_name} a las ${formatTime(cancellation.at)}. Motivo: ${cancellation.reason}`}
          </p>
        )}
      </TableCell>
      <TableCell className="align-top">{PAYMENT_METHOD_LABELS[sale.payment_method]}</TableCell>
      <TableCell className="pr-6 text-right align-top tabular-nums">
        {cancellation === null ? (
          <span className="font-medium">{formatPrice(sale.total)}</span>
        ) : (
          <s aria-label={`${formatPrice(sale.total)}, cancelada`}>{formatPrice(sale.total)}</s>
        )}
        {cancellation === null && onCancel !== undefined && (
          <button
            type="button"
            aria-label={`Cancelar venta ${sale.folio}`}
            className="-mr-1 ml-auto block rounded-sm px-1 py-1 text-xs text-destructive hover:underline"
            onClick={onCancel}
          >
            Cancelar venta
          </button>
        )}
      </TableCell>
    </TableRow>
  )
}
