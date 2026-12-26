import type { Answered, HistoryAnswers } from './clinical-history-api'

/**
 * The clinical history as the design lays it out (PantallaHistoria): its sections in order, with the
 * question labels in Spanish and the keys the API stores the answers under.
 */

export const SECTIONS = [
  { title: 'Heredofamiliares', description: 'Marca qué familiares la han tenido. Si nadie, marca «Nadie».' },
  { title: 'No patológicos', description: 'Hábitos del paciente.' },
  { title: 'Patológicos', description: 'Pregunta una por una. Si contesta que sí, anota el detalle.' },
  {
    title: 'Luz y medicamentos',
    description: '¿Ha recibido o toma alguno de estos? Pueden hacer la piel más sensible a la luz.',
  },
  { title: 'Enfermedades de la piel', description: '¿Tiene o ha tenido alguna?' },
  {
    title: 'Ginecoobstétricos',
    description: 'Son preguntas íntimas: hazlas en privado. El paciente puede no contestarlas.',
  },
  { title: 'Médico estéticos', description: 'Tratamientos estéticos que ya se haya hecho, aquí o en otro lugar.' },
  { title: 'Motivo de consulta', description: 'Con las palabras del paciente.' },
  { title: 'Valoración médica', description: 'La llena la médica. Puedes guardar la historia sin esta sección.' },
  { title: 'Revisión y firma', description: 'Lean el resumen con calma antes de firmar.' },
] as const

export const GYNECO_STEP = 5
export const REASON_STEP = 7
export const ASSESSMENT_STEP = 8
export const REVIEW_STEP = 9

/** The longest text the server keeps for each kind of answer (SaveClinicalHistoryRequest). */
export const LIMITS = { short: 255, detail: 500, assessment: 2000, reason: 5000 } as const

export const DISEASES = [
  ['diabetes', 'Diabetes'],
  ['hypertension', 'Hipertensión'],
  ['cancer', 'Cáncer'],
  ['heart_disease', 'Cardiopatías'],
] as const

export const RELATIVES = [
  ['mother', 'Madre'],
  ['father', 'Padre'],
  ['maternal_grandparents', 'Abuelos maternos'],
  ['paternal_grandparents', 'Abuelos paternos'],
  ['nobody', 'Nadie'],
] as const

export const NOBODY = 'nobody'

/** Ticks a relative for a disease; «Nadie» clears the others and the others clear «Nadie». */
export function toggleRelative(marked: readonly string[], relative: string): string[] {
  if (marked.includes(relative)) return marked.filter((other) => other !== relative)
  return relative === NOBODY ? [NOBODY] : [...marked.filter((other) => other !== NOBODY), relative]
}

export type Detail = { key: string; label: string; type?: 'number' | 'month'; options?: readonly string[] }

export type Question = {
  id: string
  step: number
  label: string
  /** How the summary names it: «Tabaquismo», «Hospitalizaciones previas»… */
  short: string
  details: readonly Detail[]
  /** Answered «Sí», the specialist hears about it before attending. */
  flagged: boolean
}

function question(
  step: number,
  id: string,
  label: string,
  short: string,
  details: Detail[] = [],
  flagged = false,
): Question {
  return { id, step, label, short, details, flagged }
}

const one = (label: string): Detail[] => [{ key: 'which', label }]
const specify: Detail[] = [{ key: 'detail', label: 'Especifique' }]
const treatment = (zone = 'Zona tratada'): Detail[] => [
  { key: 'product', label: 'Producto y marca' },
  { key: 'date', label: 'Fecha', type: 'month' },
  { key: 'zone', label: zone },
]

export const QUESTIONS: readonly Question[] = [
  question(1, 'smoking', '¿Fuma?', 'Tabaquismo', [
    { key: 'per_day', label: '¿Cuántos por día?', type: 'number' },
    { key: 'years', label: 'Años de consumo o exposición', type: 'number' },
  ]),
  question(1, 'passive_smoking', '¿Convive con personas que fuman?', 'Fumador pasivo'),
  question(1, 'alcohol', '¿Consume alcohol?', 'Alcoholismo'),
  question(2, 'hospitalizations', '¿Ha tenido hospitalizaciones?', 'Hospitalizaciones previas', [
    { key: 'times', label: '¿Cuántas veces?', type: 'number' },
    { key: 'diagnosis', label: 'Diagnóstico' },
    { key: 'date', label: 'Fecha', type: 'month' },
  ]),
  question(2, 'chronic_diseases', '¿Tiene enfermedades crónicas?', 'Enfermedades crónicas', one('Cuáles'), true),
  question(2, 'medication', '¿Toma algún medicamento?', 'Medicación', [
    { key: 'product', label: 'Nombre del producto' },
    { key: 'duration', label: 'Tiempo que lleva tomándolo' },
  ]),
  question(2, 'autoimmune', '¿Tiene alguna enfermedad autoinmune?', 'Enfermedades autoinmunes', one('Cuál'), true),
  question(2, 'obesity', '¿Obesidad?', 'Obesidad'),
  question(2, 'vascular', '¿Tiene alguna patología vascular?', 'Patología vascular', one('Cuál'), true),
  question(2, 'surgeries', '¿Ha tenido cirugías?', 'Antecedentes quirúrgicos', specify),
  question(2, 'transfusions', '¿Ha recibido transfusiones?', 'Transfusiones previas', specify),
  question(2, 'fractures', '¿Ha tenido fracturas?', 'Fracturas', specify),
  question(3, 'phototherapy', 'Fototerapia', 'Fototerapia', [], true),
  question(3, 'led_lights', 'Luces LED', 'Luces LED'),
  question(3, 'sulfonamide', 'Sulfonamida', 'Sulfonamida', [], true),
  question(3, 'tetracycline', 'Tetraciclina', 'Tetraciclina', [], true),
  question(3, 'phenothiazine', 'Fenotiazina', 'Fenotiazina', [], true),
  question(4, 'acne', 'Acné', 'Acné'),
  question(4, 'psoriasis', 'Psoriasis', 'Psoriasis', [], true),
  question(4, 'dermatitis', 'Dermatitis', 'Dermatitis', [], true),
  question(4, 'herpes', 'Herpes', 'Herpes', [], true),
  question(4, 'skin_allergies', 'Alergias en la piel', 'Alergias en la piel', [], true),
  question(4, 'impetigo', 'Impétigo', 'Impétigo', [], true),
  question(4, 'skin_cancer', 'Cáncer de piel', 'Cáncer de piel', [], true),
  question(6, 'botox', '¿Se ha aplicado toxina botulínica?', 'Toxina botulínica', treatment()),
  question(6, 'fillers', '¿Se ha aplicado rellenos?', 'Relleno', [
    { key: 'kind', label: 'Facial o corporal', options: ['Facial', 'Corporal', 'Ambos'] },
    ...treatment(),
  ]),
  question(6, 'peeling', '¿Se ha hecho peeling?', 'Peeling', treatment()),
  question(6, 'laser', '¿Se ha hecho láser?', 'Láser', treatment('Zona y tipo')),
]

/** A question still to answer: no answer yet, or «Sí» without any of its details. */
export function isUnanswered({ details }: Question, answered: Answered | undefined): boolean {
  if (answered?.answer === undefined) return true
  const filled = Object.values(answered.details ?? {}).some((value) => (value ?? '').trim() !== '')
  return answered.answer === 'yes' && details.length > 0 && !filled
}

export const GYNECO_ANSWERED = [
  ['yes', 'Sí'],
  ['not_applicable', 'No aplica'],
  ['declined', 'Prefiere no contestar'],
] as const

export const YES_NO = [
  ['yes', 'Sí'],
  ['no', 'No'],
] as const

type GynecoField = { key: string; label: string; type?: 'number' | 'date'; placeholder?: string; yesNo?: true }

/** The gynecological data, in the three groups the design shows them. */
export const GYNECO_GROUPS: readonly (readonly GynecoField[])[] = [
  [
    { key: 'menarche', label: 'Menarca (edad)', type: 'number' },
    { key: 'last_period', label: 'Última menstruación', type: 'date' },
    { key: 'rhythm', label: 'Ritmo', placeholder: '28 x 4' },
    { key: 'regular_cycles', label: 'Ciclos regulares', yesNo: true },
    { key: 'polymenorrhea', label: 'Polimenorrea', yesNo: true },
    { key: 'hypermenorrhea', label: 'Hipermenorrea', yesNo: true },
    { key: 'dysmenorrhea', label: 'Dismenorrea', yesNo: true },
    { key: 'ivsa', label: 'IVSA (edad)', type: 'number' },
    { key: 'partners', label: 'Parejas sexuales', type: 'number' },
  ],
  [
    { key: 'pregnancies', label: 'Gestas (G)', type: 'number' },
    { key: 'births', label: 'Partos (P)', type: 'number' },
    { key: 'abortions', label: 'Abortos (A)', type: 'number' },
    { key: 'cesareans', label: 'Cesáreas (C)', type: 'number' },
  ],
  [
    { key: 'last_cytology', label: 'Última citología', type: 'date' },
    { key: 'cytology_result', label: 'Resultado' },
    { key: 'contraception', label: 'Método de planificación actual' },
  ],
]

type AssessmentField = { key: string; label: string; step?: number; placeholder?: string }

/** «Valoración médica»: the signs and measures, then the doctor's notes. */
export const SIGNS: readonly AssessmentField[] = [
  { key: 'weight', label: 'Peso (kg)', step: 0.1 },
  { key: 'height', label: 'Talla (m)', step: 0.01 },
  { key: 'blood_pressure', label: 'TA', placeholder: '120/80' },
  { key: 'heart_rate', label: 'FC', step: 1 },
  { key: 'temperature', label: 'Temp. (°C)', step: 0.1 },
]

export const NOTES = [
  { key: 'exam', label: 'Exploración física', rows: 3 },
  { key: 'diagnosis', label: 'Diagnóstico', rows: 2 },
  { key: 'plan', label: 'Plan de tratamiento', rows: 3 },
] as const

function monthYear(month: string): string {
  return new Date(`${month}-15T12:00:00`).toLocaleDateString('es-MX', { month: 'short', year: 'numeric' })
}

/** The details of a «Sí» as the summary reads them: «3 por día, 5 años», «1 vez, may 2024». */
export function detailText(question: Question, answered: Answered | undefined): string {
  return question.details
    .map(({ key, type }) => {
      const value = answered?.details?.[key]?.trim() ?? ''
      if (value === '') return ''
      if (type === 'month') return monthYear(value)
      if (key === 'per_day') return `${value} por día`
      if (key === 'years') return `${value} años`
      if (key === 'times') return `${value} ${value === '1' ? 'vez' : 'veces'}`
      return value
    })
    .filter((text) => text !== '')
    .join(', ')
}

/** What the specialist must hear before attending: the flagged questions answered «Sí». */
export function warnings(answers: HistoryAnswers): string[] {
  return QUESTIONS.filter((asked) => asked.flagged && answers.questions?.[asked.id]?.answer === 'yes').map((asked) => {
    const detail = detailText(asked, answers.questions?.[asked.id])
    return asked.short + (detail === '' ? '' : ` (${detail})`)
  })
}

const LIGHT_STEP = 3

/** The section holding an answer the server pointed at, such as `answers/assessment/plan`. */
export function stepOf(field: string): number {
  const [, part, id] = field.split('/')
  if (part === 'hereditary') return 0
  if (part === 'questions') return QUESTIONS.find((asked) => asked.id === id)?.step ?? REVIEW_STEP
  if (part === 'light_detail') return LIGHT_STEP
  if (part === 'gyneco') return GYNECO_STEP
  if (part === 'reason') return REASON_STEP
  if (part === 'assessment') return ASSESSMENT_STEP
  return REVIEW_STEP
}
