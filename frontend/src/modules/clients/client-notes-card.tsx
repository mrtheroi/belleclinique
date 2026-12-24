import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { clientNotesQuery, formatShortDate, writeClientNote } from './clients-api'

export function ClientNotesCard({ clientId, canWrite }: { clientId: string; canWrite: boolean }) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const { data: notes = [], isError: notesFailed, refetch, isFetching } = useQuery(clientNotesQuery(clientId))
  const [draft, setDraft] = useState('')
  const write = useMutation({
    mutationFn: (body: string) => writeClientNote(clientId, body),
    onSuccess: (_note, sent) => {
      // Only clear what was saved: anything typed meanwhile stays to be saved next.
      setDraft((current) => (current.trim() === sent ? '' : current))
      notify('Nota guardada')
      void queryClient.invalidateQueries({ queryKey: clientNotesQuery(clientId).queryKey })
    },
  })

  return (
    <Card role="region" aria-labelledby="client-notes">
      <CardHeader>
        <CardTitle id="client-notes">Notas de evolución</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        {canWrite && (
          <div className="grid gap-2">
            <Textarea
              aria-label="Nueva nota"
              placeholder="Qué se hizo, cómo reaccionó y qué sigue"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            {write.isError && (
              <p role="alert" className="text-sm text-destructive">
                No pudimos guardar la nota. Inténtalo de nuevo.
              </p>
            )}
            <Button
              size="sm"
              className="justify-self-end"
              disabled={draft.trim() === '' || write.isPending}
              onClick={() => write.mutate(draft.trim())}
            >
              Guardar nota
            </Button>
          </div>
        )}
        {notesFailed && (
          <div role="alert" className="flex items-center justify-between gap-3 border-t pt-3 text-destructive">
            <span>No pudimos cargar las notas.</span>
            <Button size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>
              Reintentar
            </Button>
          </div>
        )}
        {notes.map((note) => (
          <article key={note.id} className="border-t pt-3">
            <p className="whitespace-pre-line">{note.body}</p>
            <p className="mt-1 text-xs text-muted-foreground">{`${formatShortDate(note.written_on)}, ${note.author_name}`}</p>
          </article>
        ))}
      </CardContent>
    </Card>
  )
}
