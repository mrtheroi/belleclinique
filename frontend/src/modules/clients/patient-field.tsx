import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { SYSTEM_UNAVAILABLE_MESSAGE } from '@/components/system/messages'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { type Client, clientsQuery, formatPhone, SEARCH_DELAY_MS } from './clients-api'

const FEWEST_LETTERS = 2

/** «Paciente»: found by name or phone. */
export function PatientField({
  id,
  patient,
  onChange,
  error,
}: {
  id: string
  patient: Client | null
  onChange: (patient: Client | null) => void
  error: string | undefined
}) {
  const [search, setSearch] = useState('')
  const typed = search.trim()
  const term = useDebouncedValue(typed, SEARCH_DELAY_MS)
  const {
    data: found,
    error: searchError,
    isFetching,
    isPlaceholderData,
    refetch,
  } = useQuery({ ...clientsQuery(1, term), enabled: patient === null && term.length >= FEWEST_LETTERS })
  const isLongEnough = typed.length >= FEWEST_LETTERS
  // The answer on hand can be for what was typed before.
  const isAnswered = typed === term && !isPlaceholderData

  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel htmlFor={id}>Paciente</FieldLabel>
      {patient === null ? (
        <>
          <Input
            id={id}
            type="search"
            placeholder="Busca por nombre o teléfono"
            autoComplete="off"
            aria-invalid={error !== undefined}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {isLongEnough && isAnswered && searchError !== null && (
            <div role="alert" className="flex items-center justify-between gap-3 text-sm text-destructive">
              <span>{SYSTEM_UNAVAILABLE_MESSAGE}</span>
              <Button type="button" size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>
                Reintentar
              </Button>
            </div>
          )}
          {isLongEnough && searchError === null && !(isAnswered && found !== undefined) && (
            <p role="status" className="px-1 text-sm text-muted-foreground">
              Buscando…
            </p>
          )}
          {isLongEnough && isAnswered && found !== undefined && (
            <div className="grid max-h-48 gap-1 overflow-y-auto">
              {found.clients.length === 0 ? (
                <p className="px-1 text-sm text-muted-foreground">
                  Nadie coincide con “{term}”. Revisa el nombre o prueba con el teléfono.
                </p>
              ) : (
                found.clients.map((candidate) => (
                  <button
                    key={candidate.id}
                    type="button"
                    className="flex items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-secondary"
                    onClick={() => onChange(candidate)}
                  >
                    <span className="font-medium">{candidate.name}</span>
                    <span className="text-muted-foreground tabular-nums">{formatPhone(candidate.phone)}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </>
      ) : (
        <div className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
          <span className="font-medium">{patient.name}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            Cambiar
          </Button>
        </div>
      )}
      <FieldError>{error}</FieldError>
    </Field>
  )
}
