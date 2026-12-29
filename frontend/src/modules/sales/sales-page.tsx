import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { LockKeyhole, LockKeyholeOpen } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { clinicClock } from '@/modules/agenda/agenda-api'
import { useNow } from '@/modules/agenda/use-now'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import { formatShortDate } from '@/modules/clients/clients-api'
import { formatPrice } from '@/modules/services/services-api'
import { CancelSaleDialog } from './cancel-sale-dialog'
import { DaySales } from './day-sales'
import { NewSaleCard } from './new-sale-card'
import { OpenRegisterDialog } from './open-register-dialog'
import { type CashRegister, formatTime, registerQuery, type Sale, salesQuery } from './sales-api'

const COLUMNS = 'grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'

function describeRegister(register: CashRegister | null, today: string): string {
  if (register === null) return 'Caja cerrada'
  const day = register.opened_on === today ? '' : ` el ${formatShortDate(register.opened_on)}`
  return `Caja abierta${day} a las ${formatTime(register.opened_at)} por ${register.opened_by_name}, fondo de ${formatPrice(register.opening_cash)}`
}

export function SalesPage() {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const { date: today } = clinicClock(useNow())
  const { data: register, error: registerError } = useQuery(registerQuery)
  const { data: sales, error: salesError } = useQuery(salesQuery(today))
  const [isOpening, setIsOpening] = useState(false)
  const [cancelling, setCancelling] = useState<Sale | null>(null)
  const canCharge = can(me, 'sales.create')

  if (register === undefined || sales === undefined) {
    // Only when there is nothing to show: failing to refresh must not take away a sale whose outcome is unknown.
    const error = registerError ?? salesError
    return error === null ? <PageHeader title="Ventas y caja" /> : <ScreenLoadError title="Ventas y caja" error={error} />
  }

  const daySales = (
    <DaySales
      sales={sales}
      cancellableRegisterId={can(me, 'sales.delete') ? register?.id : undefined}
      onCancel={setCancelling}
    />
  )
  const closed = <ClosedRegister onOpen={canCharge ? () => setIsOpening(true) : undefined} />

  return (
    <>
      <PageHeader title="Ventas y caja" subtitle={describeRegister(register, today)} />
      {register !== null && !canCharge && daySales}
      {register !== null && canCharge && (
        <div className={COLUMNS}>
          {daySales}
          <NewSaleCard />
        </div>
      )}
      {register === null && sales.length === 0 && closed}
      {register === null && sales.length > 0 && (
        <div className={COLUMNS}>
          {daySales}
          {closed}
        </div>
      )}
      {isOpening && <OpenRegisterDialog onClose={() => setIsOpening(false)} />}
      {cancelling !== null && <CancelSaleDialog sale={cancelling} onClose={() => setCancelling(null)} />}
    </>
  )
}

function ClosedRegister({ onOpen }: { onOpen: (() => void) | undefined }) {
  return (
    <Card className="items-center gap-5 px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
        <LockKeyhole aria-hidden="true" className="size-6" />
      </span>
      <div>
        <h2 className="text-base font-semibold">La caja está cerrada</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          {onOpen === undefined
            ? 'No se puede cobrar hasta que alguien con permiso la abra.'
            : 'Para cobrar, primero ábrela con el efectivo que tengas de fondo.'}
        </p>
      </div>
      {onOpen !== undefined && (
        <Button onClick={onOpen}>
          <LockKeyholeOpen />
          Abrir caja
        </Button>
      )}
    </Card>
  )
}
