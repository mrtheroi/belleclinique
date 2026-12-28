import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { searchable } from '@/lib/searchable'
import { clinicClock } from '@/modules/agenda/agenda-api'
import { useNow } from '@/modules/agenda/use-now'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import { type InventoryItem, inventoryQuery } from './inventory-api'
import { InventoryTable } from './inventory-table'
import { ItemDialog } from './item-dialog'
import { isExpiring, needsRestock } from './item-status'
import { MovementDialog } from './movement-dialog'

type Filter = 'all' | 'restock' | 'expiring'

export function InventoryPage() {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const { data: items, error } = useQuery(inventoryQuery)
  const { date: today } = clinicClock(useNow())
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState<InventoryItem | 'new' | null>(null)
  const [moving, setMoving] = useState<InventoryItem | null>(null)
  const canUpdate = can(me, 'inventory.update')

  if (error !== null) {
    return <ScreenLoadError title="Inventario" error={error} />
  }

  const passes: Record<Filter, (item: InventoryItem) => boolean> = {
    all: () => true,
    restock: needsRestock,
    expiring: (item) => isExpiring(item, today),
  }
  const count = (each: Filter) => (items ?? []).filter(passes[each]).length
  const term = searchable(search.trim())
  const shown = (items ?? []).filter(
    (item) =>
      passes[filter](item) &&
      [item.name, ...item.lots.map(({ lot }) => lot ?? '')].some((text) => searchable(text).includes(term)),
  )
  const subtitle =
    items === undefined
      ? {}
      : { subtitle: `${items.length} ${items.length === 1 ? 'artículo' : 'artículos'}, ${count('restock')} por resurtir` }

  return (
    <>
      <PageHeader title="Inventario" {...subtitle}>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Buscar artículo o lote"
            placeholder="Buscar artículo o lote"
            className="w-72 pl-8"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        {can(me, 'inventory.create') && (
          <Button onClick={() => setEditing('new')}>
            <Plus />
            Nuevo artículo
          </Button>
        )}
      </PageHeader>
      {items !== undefined && (
        <>
          <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
            <TabsList className="max-w-full overflow-x-auto">
              <TabsTrigger value="all">Todos</TabsTrigger>
              <TabsTrigger value="restock">Por resurtir ({count('restock')})</TabsTrigger>
              <TabsTrigger value="expiring">Por caducar ({count('expiring')})</TabsTrigger>
            </TabsList>
          </Tabs>
          <Card className="-mt-2 py-2">
            <InventoryTable
              items={shown}
              today={today}
              onEdit={canUpdate ? setEditing : undefined}
              onMove={canUpdate ? setMoving : undefined}
            />
            {shown.length === 0 && (
              <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                {items.length === 0 ? 'Todavía no hay artículos en el inventario.' : 'No hay artículos con ese filtro.'}
              </p>
            )}
          </Card>
        </>
      )}
      {editing !== null && <ItemDialog item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {moving !== null && <MovementDialog item={moving} onClose={() => setMoving(null)} />}
    </>
  )
}
