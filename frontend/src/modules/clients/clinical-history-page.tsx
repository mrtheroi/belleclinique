import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Check, CircleAlert, IdCard } from 'lucide-react'
import { useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { validationErrors } from '@/lib/validation-errors'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import {
  type Answered,
  type ClinicalHistory,
  type Disease,
  type HistoryAnswers,
  clinicalHistoryQuery,
  saveClinicalHistory,
} from './clinical-history-api'
import {
  ASSESSMENT_STEP,
  DISEASES,
  GYNECO_ANSWERED,
  GYNECO_GROUPS,
  GYNECO_STEP,
  LIMITS,
  stepOf,
  NOBODY,
  NOTES,
  QUESTIONS,
  REASON_STEP,
  RELATIVES,
  REVIEW_STEP,
  SECTIONS,
  SIGNS,
  type Question,
  isUnanswered,
  warnings,
  YES_NO,
  toggleRelative,
} from './clinical-history-form'
import { HistorySummary } from './clinical-history-summary'
import { ClientDataDialog } from './client-data-dialog'
import { SignaturePad } from './signature-pad'
import { type Client, SEX_LABELS, clientQuery, formatPhone, today } from './clients-api'
import { Choices } from './new-client-dialog'

/** «Historia clínica»: the paper form, one section at a time, as the design lays it out. */
export function ClinicalHistoryPage({ clientId }: { clientId: string }) {
  const clientRequest = useQuery(clientQuery(clientId))
  const historyRequest = useQuery(clinicalHistoryQuery(clientId))
  const client = clientRequest.data
  // The form starts from the history as the server has it now: a copy cached by the file may be outdated,
  // and saving from it would overwrite what someone else captured meanwhile.
  const history = historyRequest.isFetchedAfterMount && !historyRequest.isError ? historyRequest.data : undefined

  if (client === undefined || history === undefined) {
    const failed = (clientRequest.isError && client === undefined) || historyRequest.isError
    if (!failed) return null
    return (
      <div role="alert" className="grid justify-items-start gap-3 text-sm">
        <p className="text-destructive">No pudimos cargar la historia clínica. Inténtalo de nuevo.</p>
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={clientRequest.isFetching || historyRequest.isFetching}
            onClick={() => {
              if (clientRequest.isError) void clientRequest.refetch()
              if (historyRequest.isError) void historyRequest.refetch()
            }}
          >
            Reintentar
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to="/pacientes/$clientId" params={{ clientId }}>
              Volver al expediente
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  return <HistoryCapture client={client} history={history} />
}

function HistoryCapture({ client, history }: { client: Client; history: ClinicalHistory | null }) {
  const clientId = client.id
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<HistoryAnswers>(history?.answers ?? {})
  const [highlighted, setHighlighted] = useState<string[]>([])
  const [dataOpen, setDataOpen] = useState(false)
  const [signature, setSignature] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  /** What the server refused in the last save, by answer (`answers/assessment/plan`). */
  const [rejected, setRejected] = useState<Record<string, string>>({})
  const notify = useNotify()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const pause = useMutation({
    mutationFn: () => saveClinicalHistory(clientId, { answers, complete: false }),
    onSuccess: (saved) => {
      queryClient.setQueryData(clinicalHistoryQuery(clientId).queryKey, saved)
      notify('Avance guardado')
      void navigate({ to: '/pacientes/$clientId', params: { clientId } })
    },
    onMutate: () => setRejected({}),
    onError: (error) => refused(error),
  })
  const complete = useMutation({
    mutationFn: (signed: string) =>
      saveClinicalHistory(clientId, { answers, complete: true, signature: signed, confirmed: true }),
    onSuccess: (saved) => {
      queryClient.setQueryData(clinicalHistoryQuery(clientId).queryKey, saved)
      notify('Historia clínica guardada')
      void navigate({ to: '/pacientes/$clientId', params: { clientId } })
    },
    onMutate: () => setRejected({}),
    onError: (error) => refused(error),
  })
  function refused(error: unknown) {
    const errors = validationErrors(error)
    const [first] = Object.keys(errors)
    if (first === undefined) {
      notify('No pudimos guardar la historia. Inténtalo de nuevo.', 'error')
      return
    }
    goTo(stepOf(first))
    setRejected(errors)
  }
  const invalid = (field: string) => rejected[field] !== undefined
  // One save at a time: a late draft would otherwise undo a completed, signed history.
  const saving = pause.isPending || complete.isPending

  const subtitle = [client.name, client.sex === null ? null : SEX_LABELS[client.sex], formatPhone(client.phone)]
    .filter((part) => part !== null)
    .join(', ')
  const section = SECTIONS[step] ?? SECTIONS[0]
  /** The sections this client goes through: a man skips «Ginecoobstétricos». */
  const steps = SECTIONS.map((_, index) => index).filter((index) => index !== GYNECO_STEP || client.sex !== 'male')
  const position = steps.indexOf(step)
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
  const incomplete = steps.filter((index) => missingIn(index).length > 0)
  const assessed = (answers.assessment?.diagnosis ?? '').trim() !== '' && (answers.assessment?.plan ?? '').trim() !== ''

  const goTo = (index: number, missing: string[] = []) => {
    setHighlighted(missing)
    // The pad starts blank each time the review opens: the client signs and confirms what is on screen.
    if (index !== REVIEW_STEP) {
      setSignature(null)
      setConfirmed(false)
    }
    setStep(index)
  }
  const next = () => {
    const missing = missingIn(step)
    if (missing.length > 0) setHighlighted(missing)
    else goTo(steps[position + 1] ?? step)
  }
  const answer = (id: string, change: Answered) => {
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
  const setGyneco = (key: string, value: string) => {
    setAnswers((current) => ({ ...current, gyneco: { ...current.gyneco, [key]: value } }))
    if (key === 'answered') setHighlighted((current) => current.filter((missing) => missing !== 'gyneco'))
  }
  const setAssessment = (key: string, value: string) =>
    setAnswers((current) => ({ ...current, assessment: { ...current.assessment, [key]: value } }))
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
        <Link to="/pacientes/$clientId" params={{ clientId }}>
          <ArrowLeft />
          Expediente
        </Link>
      </Button>
      <PageHeader title="Historia clínica" subtitle={subtitle}>
        <Button variant="outline" onClick={() => setDataOpen(true)}>
          <IdCard />
          Datos personales
        </Button>
        <Button variant="outline" disabled={saving} onClick={() => pause.mutate()}>
          Guardar y salir
        </Button>
      </PageHeader>
      {client.has_allergies === true && (
        <p className="-mb-2 flex items-center gap-2 rounded-md bg-destructive-soft px-3 py-2 text-sm font-medium text-destructive">
          <CircleAlert className="size-4 shrink-0" />
          Alergia: {client.allergies?.toLowerCase()}
        </p>
      )}
      {/* While saving, nothing can change: an edit made now would not be in what is being saved. */}
      <fieldset
        disabled={saving}
        className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[230px_minmax(0,1fr)]"
      >
        <nav aria-label="Secciones de la historia clínica">
          <ol className="flex gap-1 overflow-x-auto lg:flex-col">
            {steps.map((index, place) => {
              const { title } = SECTIONS[index] ?? SECTIONS[0]
              const done =
                index === ASSESSMENT_STEP ? assessed : index < ASSESSMENT_STEP && missingIn(index).length === 0
              return (
                <li key={title} className="shrink-0">
                  <button
                    type="button"
                    aria-current={index === step ? 'step' : undefined}
                    onClick={() => goTo(index)}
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
                      {done ? <Check className="size-3.5" aria-label="Completa" /> : place + 1}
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
            {Object.entries(rejected).some(([field]) => stepOf(field) === step) && (
              <Alert variant="destructive" className="border-destructive bg-destructive-soft">
                <CircleAlert />
                <AlertTitle>Corrige estos datos para guardar</AlertTitle>
                <AlertDescription className="text-destructive">
                  {Object.entries(rejected)
                    .filter(([field]) => stepOf(field) === step)
                    .map(([field, message]) => (
                      <p key={field}>{message}</p>
                    ))}
                </AlertDescription>
              </Alert>
            )}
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
                              'py-3.5 text-left align-middle font-medium',
                              highlighted.includes(disease) && 'text-destructive',
                            )}
                          >
                            {diseaseLabel}
                          </th>
                          {RELATIVES.map(([relative, label]) => (
                            <td key={relative} className="px-2 align-middle">
                              <div className="flex h-6 items-center justify-center">
                                <Checkbox
                                  aria-label={`${diseaseLabel}: ${label}`}
                                  aria-invalid={highlighted.includes(disease)}
                                  checked={(hereditary[disease] ?? []).includes(relative)}
                                  onCheckedChange={() => markRelative(disease, relative)}
                                />
                              </div>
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
                      maxLength={LIMITS.short}
                      aria-invalid={invalid('answers/hereditary/cancer_type')}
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
                  maxLength={LIMITS.detail}
                  aria-invalid={invalid('answers/light_detail')}
                  placeholder="Dosis, fecha o tratamiento"
                  value={answers.light_detail ?? ''}
                  onChange={(event) => setAnswers((current) => ({ ...current, light_detail: event.target.value }))}
                />
              </div>
            )}
            {step === GYNECO_STEP && (
              <>
                <div className="sm:w-72">
                  <SelectField
                    id="h-gyneco-answered"
                    label="¿Se contesta esta sección?"
                    options={GYNECO_ANSWERED}
                    value={answers.gyneco?.answered ?? ''}
                    error={highlighted.includes('gyneco') ? 'Completa este dato.' : undefined}
                    onChange={(value) => setGyneco('answered', value)}
                  />
                </div>
                {answers.gyneco?.answered === 'yes' &&
                  GYNECO_GROUPS.map((group, index) => (
                    <div
                      key={index}
                      className={cn(
                        'grid items-start gap-5 border-t pt-5',
                        ['sm:grid-cols-2 lg:grid-cols-3', 'grid-cols-2 sm:grid-cols-4', 'sm:grid-cols-3'][index],
                      )}
                    >
                      {group.map((field) =>
                        field.yesNo ? (
                          <SelectField
                            key={field.key}
                            id={`h-gyneco-${field.key}`}
                            label={field.label}
                            options={YES_NO}
                            value={answers.gyneco?.[field.key] ?? ''}
                            onChange={(value) => setGyneco(field.key, value)}
                          />
                        ) : (
                          <div key={field.key} className="grid gap-2">
                            <Label htmlFor={`h-gyneco-${field.key}`}>{field.label}</Label>
                            <Input
                              id={`h-gyneco-${field.key}`}
                              maxLength={LIMITS.short}
                              aria-invalid={invalid(`answers/gyneco/${field.key}`)}
                              type={field.type ?? 'text'}
                              min={field.type === 'number' ? 0 : undefined}
                              max={field.type === 'date' ? today() : undefined}
                              placeholder={field.placeholder}
                              value={answers.gyneco?.[field.key] ?? ''}
                              onChange={(event) => setGyneco(field.key, event.target.value)}
                            />
                          </div>
                        ),
                      )}
                    </div>
                  ))}
              </>
            )}
            {step === REASON_STEP && (
              <div className="grid gap-2">
                <Label htmlFor="h-reason" className={cn(highlighted.includes('reason') && 'text-destructive')}>
                  ¿Qué le gustaría atender o mejorar?
                </Label>
                <Textarea
                  id="h-reason"
                  maxLength={LIMITS.reason}
                  rows={6}
                  aria-invalid={highlighted.includes('reason') || invalid('answers/reason')}
                  value={answers.reason ?? ''}
                  onChange={(event) => {
                    setAnswers((current) => ({ ...current, reason: event.target.value }))
                    setHighlighted([])
                  }}
                />
                {highlighted.includes('reason') && <p className="text-sm text-destructive">Completa este dato.</p>}
              </div>
            )}
            {step === ASSESSMENT_STEP && (
              <>
                <div className="grid grid-cols-2 gap-5 sm:grid-cols-5">
                  {SIGNS.map((sign) => (
                    <div key={sign.key} className="grid gap-2">
                      <Label htmlFor={`h-${sign.key}`}>{sign.label}</Label>
                      <Input
                        id={`h-${sign.key}`}
                        maxLength={LIMITS.assessment}
                        aria-invalid={invalid(`answers/assessment/${sign.key}`)}
                        type={sign.step === undefined ? 'text' : 'number'}
                        min={sign.step === undefined ? undefined : 0}
                        step={sign.step}
                        placeholder={sign.placeholder}
                        value={answers.assessment?.[sign.key] ?? ''}
                        onChange={(event) => setAssessment(sign.key, event.target.value)}
                      />
                    </div>
                  ))}
                </div>
                {NOTES.map((note) => (
                  <div key={note.key} className="grid gap-2">
                    <Label htmlFor={`h-${note.key}`}>{note.label}</Label>
                    <Textarea
                      id={`h-${note.key}`}
                      maxLength={LIMITS.assessment}
                      aria-invalid={invalid(`answers/assessment/${note.key}`)}
                      rows={note.rows}
                      value={answers.assessment?.[note.key] ?? ''}
                      onChange={(event) => setAssessment(note.key, event.target.value)}
                    />
                  </div>
                ))}
              </>
            )}
            {step === REVIEW_STEP && (
              <>
                {warnings(answers).length > 0 && (
                  <Alert className="border-warning bg-warning-soft text-warning">
                    <CircleAlert />
                    <AlertTitle>Avisa a la especialista antes de atender</AlertTitle>
                    <AlertDescription className="text-warning">{warnings(answers).join(', ')}.</AlertDescription>
                  </Alert>
                )}
                {incomplete.length > 0 && (
                  <Alert variant="destructive" className="border-destructive bg-destructive-soft">
                    <CircleAlert />
                    <AlertTitle>Faltan datos</AlertTitle>
                    <AlertDescription className="text-destructive">
                      <div className="flex flex-wrap gap-x-4">
                        {incomplete.map((index) => (
                          <button
                            key={index}
                            type="button"
                            className="underline underline-offset-4"
                            onClick={() => goTo(index, missingIn(index))}
                          >
                            {SECTIONS[index]?.title}
                          </button>
                        ))}
                      </div>
                    </AlertDescription>
                  </Alert>
                )}
                <HistorySummary answers={answers} sex={client.sex} />
                <SignaturePad onChange={setSignature} />
                <label className="flex items-start gap-3 text-sm">
                  <Checkbox
                    className="mt-0.5"
                    checked={confirmed}
                    onCheckedChange={(checked) => setConfirmed(checked === true)}
                  />
                  El paciente leyó el resumen y confirma que la información es correcta.
                </label>
              </>
            )}
          </CardContent>
          <CardFooter className="justify-between border-t">
            {step > 0 ? (
              <Button variant="outline" onClick={() => goTo(steps[position - 1] ?? 0)}>
                <ArrowLeft />
                Anterior
              </Button>
            ) : (
              <span />
            )}
            {step < REVIEW_STEP ? (
              <Button onClick={next}>
                Siguiente
                <ArrowRight />
              </Button>
            ) : (
              <Button
                disabled={incomplete.length > 0 || signature === null || !confirmed || saving}
                onClick={() => signature !== null && complete.mutate(signature)}
              >
                <Check />
                Guardar historia clínica
              </Button>
            )}
          </CardFooter>
        </Card>
      </fieldset>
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
  answered: Answered | undefined
  invalid: boolean
  onChange: (change: Answered) => void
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
            const set = (value: string) => onChange({ details: { ...details, [detail.key]: value } })
            if (detail.options !== undefined)
              return (
                <SelectField
                  key={detail.key}
                  id={id}
                  label={detail.label}
                  options={detail.options.map((option) => [option, option] as const)}
                  value={details[detail.key] ?? ''}
                  onChange={set}
                />
              )
            return (
              <div key={detail.key} className="grid gap-2">
                <Label htmlFor={id}>{detail.label}</Label>
                <Input
                  id={id}
                  maxLength={LIMITS.detail}
                  type={detail.type ?? 'text'}
                  min={detail.type === 'number' ? 0 : undefined}
                  max={detail.type === 'month' ? today().slice(0, 7) : undefined}
                  value={details[detail.key] ?? ''}
                  onChange={(event) => set(event.target.value)}
                />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

type SelectFieldProps = {
  id: string
  label: string
  options: readonly (readonly [string, string])[]
  value: string
  error?: string | undefined
  onChange: (value: string) => void
}

function SelectField({ id, label, options, value, error, onChange }: SelectFieldProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className={cn(error !== undefined && 'text-destructive')}>
        {label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full" aria-invalid={error !== undefined}>
          <SelectValue placeholder="Elige una opción" />
        </SelectTrigger>
        <SelectContent>
          {options.map(([option, optionLabel]) => (
            <SelectItem key={option} value={option}>
              {optionLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error !== undefined && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
