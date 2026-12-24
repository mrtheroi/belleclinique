import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { HistoryAnswers } from './clinical-history-api'
import { DISEASES, GYNECO_ANSWERED, NOBODY, QUESTIONS, RELATIVES, detailText } from './clinical-history-form'
import type { Sex } from './clients-api'

function dayMonthYear(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
}

const GYNECO_SUMMARY = [
  ['menarche', 'Menarca'],
  ['last_period', 'Última menstruación'],
  ['rhythm', 'Ritmo'],
  ['regular_cycles', 'Ciclos regulares'],
  ['polymenorrhea', 'Polimenorrea'],
  ['hypermenorrhea', 'Hipermenorrea'],
  ['dysmenorrhea', 'Dismenorrea'],
  ['ivsa', 'IVSA'],
  ['partners', 'Parejas'],
  ['pregnancies', 'G'],
  ['births', 'P'],
  ['abortions', 'A'],
  ['cesareans', 'C'],
  ['last_cytology', 'Última citología'],
  ['cytology_result', 'Resultado'],
  ['contraception', 'Método'],
] as const

function gynecoText(gyneco: HistoryAnswers['gyneco']): string | undefined {
  const answeredWith = gyneco?.answered
  if (answeredWith === undefined) return undefined
  if (answeredWith !== 'yes') return GYNECO_ANSWERED.find(([value]) => value === answeredWith)?.[1]
  const parts = GYNECO_SUMMARY.flatMap(([key, label]) => {
    const value = gyneco?.[key]?.trim() ?? ''
    if (value === '') return []
    if (key === 'last_period' || key === 'last_cytology') return [`${label}: ${dayMonthYear(value)}`]
    if (value === 'yes' || value === 'no') return [`${label}: ${value === 'yes' ? 'sí' : 'no'}`]
    return [`${label}: ${value.toLowerCase()}`]
  })
  return parts.length > 0 ? parts.join('. ') : 'Sin datos'
}

const SIGN_SUMMARY = [
  ['weight', 'Peso', ' kg'],
  ['height', 'Talla', ' m'],
  ['blood_pressure', 'TA', ''],
  ['heart_rate', 'FC', ''],
  ['temperature', 'Temperatura', ' °C'],
] as const

function Item({ term, children, strong = true }: { term: string; children: ReactNode; strong?: boolean }) {
  return (
    <div>
      <dt className="text-muted-foreground">{term}</dt>
      <dd className={cn('mt-0.5', strong && 'font-medium')}>{children}</dd>
    </div>
  )
}

/** The history in a few lines, as the client reads it before signing and the file shows it later. */
export function HistorySummary({ answers, sex }: { answers: HistoryAnswers; sex: Sex | null }) {
  const hereditary = answers.hereditary ?? {}
  const withRelatives = DISEASES.filter(([disease]) => (hereditary[disease] ?? []).some((who) => who !== NOBODY))
  const yes = QUESTIONS.filter((asked) => answers.questions?.[asked.id]?.answer === 'yes')
  const no = QUESTIONS.filter((asked) => answers.questions?.[asked.id]?.answer === 'no')
  const gyneco = gynecoText(answers.gyneco)
  const assessment = answers.assessment ?? {}
  const filled = (key: string) => (assessment[key] ?? '').trim()
  const signs = SIGN_SUMMARY.filter(([key]) => filled(key) !== '')
    .map(([key, label, unit]) => `${label} ${filled(key)}${unit}`)
    .join(', ')
  const lightDetail = (answers.light_detail ?? '').trim()

  return (
    <dl aria-label="Resumen de la historia clínica" className="grid gap-4 text-sm">
      <Item term="Motivo de consulta">{(answers.reason ?? '').trim() || 'Sin registrar'}</Item>
      <Item term="Heredofamiliares">
        {withRelatives.length > 0
          ? withRelatives.map(([disease, label]) => (
              <span key={disease} className="block">
                {label}
                {disease === 'cancer' && (hereditary.cancer_type ?? '').trim() !== ''
                  ? ` (${hereditary.cancer_type})`
                  : ''}
                {': '}
                {(hereditary[disease] ?? [])
                  .map((who) => RELATIVES.find(([relative]) => relative === who)?.[1] ?? who)
                  .join(', ')
                  .toLowerCase()}
              </span>
            ))
          : DISEASES.every(([disease]) => (hereditary[disease] ?? []).length > 0)
            ? 'Ninguno'
            : 'Sin registrar'}
      </Item>
      <Item term="Contestó que sí">
        {yes.length > 0
          ? yes.map((asked) => {
              const detail = detailText(asked, answers.questions?.[asked.id])
              return (
                <span key={asked.id} className="block">
                  {asked.short}
                  {detail !== '' && `: ${detail}`}
                </span>
              )
            })
          : 'Nada'}
      </Item>
      {lightDetail !== '' && <Item term="Luz y medicamentos, detalle">{lightDetail}</Item>}
      <Item term="Contestó que no" strong={false}>
        {no.length > 0
          ? no
              .map((asked, index) => (index === 0 ? asked.short : asked.short[0]?.toLowerCase() + asked.short.slice(1)))
              .join(', ')
          : 'Nada todavía'}
      </Item>
      {gyneco !== undefined && sex !== 'male' && (
        <Item term="Ginecoobstétricos" strong={false}>
          {gyneco}
        </Item>
      )}
      <div className="grid gap-4 border-t pt-4">
        {filled('diagnosis') !== '' || filled('exam') !== '' || filled('plan') !== '' || signs !== '' ? (
          <>
            {signs !== '' && (
              <Item term="Signos y medidas" strong={false}>
                {signs}
              </Item>
            )}
            {filled('exam') !== '' && (
              <Item term="Exploración física" strong={false}>
                {filled('exam')}
              </Item>
            )}
            <Item term="Diagnóstico">{filled('diagnosis') || 'Sin registrar'}</Item>
            <Item term="Plan de tratamiento">{filled('plan') || 'Sin registrar'}</Item>
          </>
        ) : (
          <Item term="Valoración médica" strong={false}>
            Pendiente de la médica
          </Item>
        )}
      </div>
    </dl>
  )
}
