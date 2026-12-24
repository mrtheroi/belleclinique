/**
 * The clinical history as the design lays it out (PantallaHistoria): its sections in order, with the
 * question labels in Spanish and the keys the API stores the answers under.
 */

export const SECTIONS = [
  { title: 'Heredofamiliares', description: 'Marca qué familiares la han tenido. Si nadie, marca «Nadie».' },
  { title: 'No patológicos', description: 'Hábitos del cliente.' },
  { title: 'Patológicos', description: 'Pregunta una por una. Si contesta que sí, anota el detalle.' },
  {
    title: 'Luz y medicamentos',
    description: '¿Ha recibido o toma alguno de estos? Pueden hacer la piel más sensible a la luz.',
  },
  { title: 'Enfermedades de la piel', description: '¿Tiene o ha tenido alguna?' },
  {
    title: 'Ginecoobstétricos',
    description: 'Son preguntas íntimas: hazlas en privado. El cliente puede no contestarlas.',
  },
  { title: 'Médico estéticos', description: 'Tratamientos estéticos que ya se haya hecho, aquí o en otro lugar.' },
  { title: 'Motivo de consulta', description: 'Con las palabras del cliente.' },
  { title: 'Valoración médica', description: 'La llena la médica. Puedes guardar la historia sin esta sección.' },
  { title: 'Revisión y firma', description: 'Lean el resumen con calma antes de firmar.' },
] as const

export const GYNECO_STEP = 5
export const REASON_STEP = 7
export const ASSESSMENT_STEP = 8
export const REVIEW_STEP = 9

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

type Answered = { answer?: 'yes' | 'no'; details?: Record<string, string> }

/** A question still to answer: no answer yet, or «Sí» without any of its details. */
export function isUnanswered({ details }: Question, answered: Answered | undefined): boolean {
  if (answered?.answer === undefined) return true
  const filled = Object.values(answered.details ?? {}).some((value) => value.trim() !== '')
  return answered.answer === 'yes' && details.length > 0 && !filled
}
