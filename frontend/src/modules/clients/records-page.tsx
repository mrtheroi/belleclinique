import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ListPager } from '@/components/list-pager'
import { PageHeader } from '@/components/page-header'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { currentUserQuery } from '@/modules/auth/auth-api'
import { can } from '@/modules/auth/can'
import { ClientSearch, NobodyFound } from './client-search'
import { clientsQuery, pendingHistoriesQuery, SEARCH_DELAY_MS } from './clients-api'
import { RecordsTable } from './records-table'

export function RecordsPage() {
  const { data: me } = useSuspenseQuery(currentUserQuery)
  const [pageNumber, setPageNumber] = useState(1)
  const [search, setSearch] = useState('')
  const term = useDebouncedValue(search.trim(), SEARCH_DELAY_MS)
  const { data: page, error } = useQuery(clientsQuery(pageNumber, term))
  // Counts every patient, also while a search narrows the list.
  const { data: pending } = useQuery(pendingHistoriesQuery)

  if (error !== null) {
    return <ScreenLoadError title="Expedientes clínicos" error={error} />
  }

  const subtitle =
    pending === undefined
      ? undefined
      : pending === 1
        ? '1 historia clínica por completar'
        : `${pending} historias clínicas por completar`

  return (
    <>
      <PageHeader title="Expedientes clínicos" {...(subtitle === undefined ? {} : { subtitle })}>
        <ClientSearch
          value={search}
          onChange={(value) => {
            setSearch(value)
            setPageNumber(1)
          }}
        />
      </PageHeader>
      {page !== undefined &&
        (page.clients.length === 0 && term !== '' ? (
          <NobodyFound term={term} />
        ) : (
          <RecordsTable clients={page.clients} canCapture={can(me, 'records.create')} />
        ))}
      {page !== undefined && (
        <ListPager
          label="Páginas de expedientes"
          currentPage={page.currentPage}
          lastPage={page.lastPage}
          onPageChange={setPageNumber}
        />
      )}
    </>
  )
}
