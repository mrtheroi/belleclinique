import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Check, CircleAlert, IdCard } from 'lucide-react'
import { useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import {
  type ClinicalHistory,
  type Disease,
  type HistoryAnswers,
  clinicalHistoryQuery,
  saveClinicalHistory,
} from './clinical-history-api'
import {
  ASSESSMENT_STEP,
  DISEASES,
  GYNECO_STEP,
  NOBODY,
  QUESTIONS,
  REASON_STEP,
  RELATIVES,
  SECTIONS,
  type Question,
  isUnanswered,
  toggleRelative,
} from './clinical-history-form'
import { ClientDataDialog } from './client-data-dialog'
import { type Client, SEX_LABELS, clientQuery, formatPhone } from './clients-api'
import { Choices } from './new-client-dialog'

/** «Historia clínica»: the paper form, one section at a time, as the design lays it out. */
export function ClinicalHistoryPage({ clientId }: { clientId: string }) {
  const { data: client } = useQuery(clientQuery(clientId))
  const { data: history } = useQuery(clinicalHistoryQuery(clientId))

  if (client === undefined || history === undefined) return null

  return <HistoryCapture client={client} history={history} />
}

function HistoryCapture({ client, history }: { client: Client; history: ClinicalHistory | null }) {
  const clientId = client.id
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<HistoryAnswers>(history?.answers ?? {})
  const [highlighted, setHighlighted] = useState<string[]>([])
  const [dataOpen, setDataOpen] = useState(false)
  const notify = useNotify()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const pause = useMutation({
    mutationFn: () => saveClinicalHistory(clientId, { answers, complete: false }),
    onSuccess: (saved) => {
      queryClient.setQueryData(clinicalHistoryQuery(clientId).queryKey, saved)
      notify('Avance guardado')
      void navigate({ to: '/clientes/$clientId', params: { clientId } })
    },
    onError: () => notify('No pudimos guardar la historia. Inténtalo de nuevo.', 'error'),
  })

  const subtitle = [client.name, client.sex === null ? null : SEX_LABELS[client.sex], formatPhone(client.phone)]
    .filter((part) => part !== null)
    .join(', ')
  const section = SECTIONS[step] ?? SECTIONS[0]
  const hereditary = answers.hereditary ?? {}

  /** What a section still needs, by the key of each unanswered item. */
  const missingIn = (index: number): string[] => {
    if (index === 0)
      return DISEASES.filter(([disease]) => (hereditary[disease] ?? []).length === 0).map(([disease]) => disease)
    if (index === GYNECO_STEP) return client.sex === 'male' || answers.gyneco?.answered !== undefined ? [] : ['gyneco']
    if (index === REASON_STEP) return (answers.reason ?? '').trim() === '' ? ['reason'] : []
    if (index >= ASSESSMENT_STEP) return []
    return QUESTIONS.filter((asked) => asked.step === index && isUnanswered(asked, answers.questions?.[asked.id])).map(
      (asked) => asked.id,
    )
  }
  const assessed = (answers.assessment?.diagnosis ?? '').trim() !== '' && (answers.assessment?.plan ?? '').trim() !== ''

  const goTo = (index: number, missing: string[] = []) => {
    setHighlighted(missing)
    setStep(index)
  }
  const next = () => {
    const missing = missingIn(step)
    if (missing.length > 0) setHighlighted(missing)
    else goTo(step + 1)
  }
  const answer = (id: string, change: { answer?: 'yes' | 'no'; details?: Record<string, string> }) => {
    setAnswers((current) => ({
      ...current,
      questions: { ...current.questions, [id]: { ...current.questions?.[id], ...change } },
    }))
    setHighlighted((current) => current.filter((key) => key !== id))
  }
  const questionsOf = (index: number, columns = false) => (
    <div className={columns ? 'grid gap-x-10 border-t sm:grid-cols-2 [&>*]:border-b' : 'divide-y border-y'}>
      {QUESTIONS.filter((asked) => asked.step === index).map((asked) => (
        <YesNoQuestion
          key={asked.id}
          question={asked}
          answered={answers.questions?.[asked.id]}
          invalid={highlighted.includes(asked.id)}
          onChange={(change) => answer(asked.id, change)}
        />
      ))}
    </div>
  )
  const markRelative = (disease: Disease, relative: string) => {
    setAnswers((current) => ({
      ...current,
      hereditary: { ...current.hereditary, [disease]: toggleRelative(current.hereditary?.[disease] ?? [], relative) },
    }))
    setHighlighted((current) => current.filter((key) => key !== disease))
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-mb-3 -ml-2 w-fit text-muted-foreground">
        <Link to="/clientes/$clientId" params={{ clientId }}>
          <ArrowLeft />
          Expediente
        </Link>
      </Button>
      <PageHeader title="Historia clínica" subtitle={subtitle}>
        <Button variant="outline" onClick={() => setDataOpen(true)}>
          <IdCard />
          Datos personales
        </Button>
        <Button variant="outline" disabled={pause.isPending} onClick={() => pause.mutate()}>
          Guardar y salir
        </Button>
      </PageHeader>
      {client.has_allergies === true && (
        <p className="-mb-2 flex items-center gap-2 rounded-md bg-destructive-soft px-3 py-2 text-sm font-medium text-destructive">
          <CircleAlert className="size-4 shrink-0" />
          Alergia: {client.allergies?.toLowerCase()}
        </p>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label="Secciones de la historia clínica">
          <ol className="flex gap-1 overflow-x-auto lg:flex-col">
            {SECTIONS.map(({ title }, index) => {
              const done =
                index === ASSESSMENT_STEP ? assessed : index < ASSESSMENT_STEP && missingIn(index).length === 0
              return (
                <li key={title} className="shrink-0">
                  <button
                    type="button"
                    aria-current={index === step ? 'step' : undefined}
                    onClick={() => setStep(index)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-secondary',
                      index === step && 'bg-secondary font-medium text-secondary-foreground',
                    )}
                  >
                    <span
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-full border border-input text-xs tabular-nums',
                        done && 'border-primary bg-primary text-primary-foreground',
                      )}
                    >
                      {done ? <Check className="size-3.5" aria-label="Completa" /> : index + 1}
                    </span>
                    {title}
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
        <Card>
          <CardHeader>
            <CardTitle>{section.title}</CardTitle>
            <CardDescription>{section.description}</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-5">
            {step === 0 && (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="py-2 text-left font-medium">Enfermedad</th>
                        {RELATIVES.map(([relative, label]) => (
                          <th key={relative} className="px-2 py-2 text-center font-medium">
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {DISEASES.map(([disease, diseaseLabel]) => (
                        <tr key={disease} className="border-b">
                          <th
                            className={cn(
                              'py-3.5 text-left font-medium',
                              highlighted.includes(disease) && 'text-destructive',
                            )}
                          >
                            {diseaseLabel}
                          </th>
                          {RELATIVES.map(([relative, label]) => (
                            <td key={relative} className="text-center">
                              <Checkbox
                                aria-label={`${diseaseLabel}: ${label}`}
                                aria-invalid={highlighted.includes(disease)}
                                checked={(hereditary[disease] ?? []).includes(relative)}
                                onCheckedChange={() => markRelative(disease, relative)}
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {(hereditary.cancer ?? []).some((relative) => relative !== NOBODY) && (
                  <div className="grid gap-2">
                    <Label htmlFor="h-cancer-type">Tipo de cáncer</Label>
                    <Input
                      id="h-cancer-type"
                      placeholder="Por ejemplo, de hígado"
                      value={hereditary.cancer_type ?? ''}
                      onChange={(event) =>
                        setAnswers((current) => ({
                          ...current,
                          hereditary: { ...current.hereditary, cancer_type: event.target.value },
                        }))
                      }
                    />
                  </div>
                )}
                {highlighted.length > 0 && (
                  <p role="alert" className="text-sm text-destructive">
                    Marca una opción en cada enfermedad.
                  </p>
                )}
              </>
            )}
            {[1, 2, 6].includes(step) && questionsOf(step)}
            {[3, 4].includes(step) && questionsOf(step, true)}
            {step === 3 && (
              <div className="grid gap-2">
                <Label htmlFor="h-light-detail">Especifique</Label>
                <Input
                  id="h-light-detail"
                  placeholder="Dosis, fecha o tratamiento"
                  value={answers.light_detail ?? ''}
                  onChange={(event) => setAnswers((current) => ({ ...current, light_detail: event.target.value }))}
                />
              </div>
            )}
          </CardContent>
          <CardFooter className="justify-between border-t">
            {step > 0 ? (
              <Button variant="outline" onClick={() => goTo(step - 1)}>
                <ArrowLeft />
                Anterior
              </Button>
            ) : (
              <span />
            )}
            <Button onClick={next}>
              Siguiente
              <ArrowRight />
            </Button>
          </CardFooter>
        </Card>
      </div>
      <ClientDataDialog
        client={dataOpen ? client : null}
        onClose={() => setDataOpen(false)}
        onSaved={(saved) => queryClient.setQueryData(clientQuery(saved.id).queryKey, saved)}
        linksToFile={false}
      />
    </>
  )
}

type YesNoQuestionProps = {
  question: Question
  answered: { answer?: 'yes' | 'no'; details?: Record<string, string> } | undefined
  invalid: boolean
  onChange: (change: { answer?: 'yes' | 'no'; details?: Record<string, string> }) => void
}

/** One question of the form: «No» / «Sí», and its details once the answer is «Sí». */
function YesNoQuestion({ question, answered, invalid, onChange }: YesNoQuestionProps) {
  const details = answered?.details ?? {}
  const labelId = `q-${question.id}`

  return (
    <div className="grid gap-3 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span id={labelId} className={cn('text-sm', invalid && 'font-medium text-destructive')}>
          {question.label}
        </span>
        <Choices
          labelledBy={labelId}
          name={labelId}
          className="flex gap-2"
          invalid={invalid}
          options={[
            ['no', 'No'],
            ['yes', 'Sí'],
          ]}
          value={answered?.answer ?? ''}
          onChange={(value) => onChange({ answer: value })}
        />
      </div>
      {answered?.answer === 'yes' && question.details.length > 0 && (
        <div
          className={cn(
            'grid items-start gap-3',
            question.details.length > 1 && 'sm:grid-cols-2',
            question.details.length === 3 && 'lg:grid-cols-3',
          )}
        >
          {question.details.map((detail) => {
            const id = `d-${question.id}-${detail.key}`
            return (
              <div key={detail.key} className="grid gap-2">
                <Label htmlFor={id}>{detail.label}</Label>
                <Input
                  id={id}
                  type={detail.type ?? 'text'}
                  min={detail.type === 'number' ? 0 : undefined}
                  value={details[detail.key] ?? ''}
                  onChange={(event) => onChange({ details: { ...details, [detail.key]: event.target.value } })}
                />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
