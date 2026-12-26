import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clientDocument, clientFixture, meDocument, sentDocument, validationErrorDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const lucia = clientFixture({ id: 7, name: 'Lucía Fernández', has_allergies: true, allergies: 'Penicilina' })
const historyUrl = '/api/clients/7/clinical-history'

function pathOf(url: string): string {
  return url.split('?')[0] ?? url
}

function historyDocument(attributes: Record<string, unknown>) {
  return {
    data: { id: '3', type: 'clinical-histories', attributes, links: { self: `http://localhost:8000${historyUrl}` } },
    links: { self: `http://localhost:8000${historyUrl}` },
  }
}

function api(history: unknown = { data: null }, client = lucia) {
  return mockApi((url, init) => {
    const path = pathOf(url)
    if (path === '/api/me') return { status: 200, body: meDocument(me) }
    if (path === '/api/clients/7') return { status: 200, body: clientDocument(client) }
    if (path === '/api/clients/7/notes') return { status: 200, body: { data: [], links: { self: '' } } }
    if (path === historyUrl && init?.method === 'PUT') {
      const sent = sentDocument(init) as { data: { attributes: Record<string, unknown> } }
      return {
        status: 200,
        body: historyDocument({
          status: 'draft',
          signed: false,
          captured_by: null,
          completed_on: null,
          ...sent.data.attributes,
        }),
      }
    }
    if (path === historyUrl) return { status: 200, body: history }
    return undefined
  })
}

const allNo = Object.fromEntries(
  [
    'smoking',
    'passive_smoking',
    'alcohol',
    'hospitalizations',
    'chronic_diseases',
    'medication',
    'autoimmune',
    'obesity',
    'vascular',
    'surgeries',
    'transfusions',
    'fractures',
    'phototherapy',
    'led_lights',
    'sulfonamide',
    'tetracycline',
    'phenothiazine',
    'acne',
    'psoriasis',
    'dermatitis',
    'herpes',
    'skin_allergies',
    'impetigo',
    'skin_cancer',
    'botox',
    'fillers',
    'peeling',
    'laser',
  ].map((id) => [id, { answer: 'no' }]),
)

/** A paused history with every section answered, as the design's demo client. */
const answered = {
  hereditary: {
    diabetes: ['mother', 'paternal_grandparents'],
    hypertension: ['nobody'],
    cancer: ['father'],
    heart_disease: ['nobody'],
    cancer_type: 'De hígado',
  },
  questions: {
    ...allNo,
    smoking: { answer: 'yes', details: { per_day: '3', years: '5' } },
    hospitalizations: { answer: 'yes', details: { times: '1', date: '2024-05' } },
    autoimmune: { answer: 'yes', details: { which: 'Lupus' } },
    phototherapy: { answer: 'yes' },
  },
  light_detail: 'Hace dos años',
  gyneco: { answered: 'declined' },
  reason: 'Manchas en las mejillas',
}

function pausedWith(answers: unknown) {
  return historyDocument({ status: 'draft', answers, signed: false, captured_by: null, completed_on: null })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('clinical history capture', () => {
  it('S1/S8: shows the client, the sections of the form and starts on «Heredofamiliares»', async () => {
    api()
    renderApp('/pacientes/7/historia')

    expect(await screen.findByRole('heading', { level: 1, name: 'Historia clínica' })).toBeInTheDocument()
    expect(await screen.findByText('Lucía Fernández, Mujer, 55 1234 5678')).toBeInTheDocument()
    expect(screen.getByText('Alergia: penicilina')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Expediente' })).toHaveAttribute('href', '/pacientes/7')
    const nav = within(screen.getByRole('navigation', { name: 'Secciones de la historia clínica' }))
    expect(nav.getAllByRole('button').map((button) => button.textContent)).toEqual([
      '1Heredofamiliares',
      '2No patológicos',
      '3Patológicos',
      '4Luz y medicamentos',
      '5Enfermedades de la piel',
      '6Ginecoobstétricos',
      '7Médico estéticos',
      '8Motivo de consulta',
      '9Valoración médica',
      '10Revisión y firma',
    ])
    expect(nav.getByRole('button', { name: /Heredofamiliares/ })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('Marca qué familiares la han tenido. Si nadie, marca «Nadie».')).toBeInTheDocument()
  })

  it('S2: marks relatives per disease, «Nadie» alone, the cancer type, and does not go on with a disease unmarked', async () => {
    api()
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    const diabetesMother = await screen.findByRole('checkbox', { name: 'Diabetes: Madre' })

    await user.click(diabetesMother)
    await user.click(screen.getByRole('checkbox', { name: 'Diabetes: Nadie' }))
    expect(diabetesMother).not.toBeChecked()
    await user.click(diabetesMother)
    expect(screen.getByRole('checkbox', { name: 'Diabetes: Nadie' })).not.toBeChecked()
    expect(screen.queryByLabelText('Tipo de cáncer')).not.toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Cáncer: Abuelos paternos' }))
    expect(screen.getByLabelText('Tipo de cáncer')).toHaveAttribute('placeholder', 'Por ejemplo, de hígado')

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Marca una opción en cada enfermedad.')
    expect(screen.getByRole('button', { name: /Heredofamiliares/ })).toHaveAttribute('aria-current', 'step')

    await user.click(screen.getByRole('checkbox', { name: 'Hipertensión: Nadie' }))
    await user.click(screen.getByRole('checkbox', { name: 'Cardiopatías: Padre' }))
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByRole('button', { name: /No patológicos/ })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('button', { name: /Heredofamiliares/ })).toContainElement(screen.getByLabelText('Completa'))
  })

  it('S3: asks each yes/no question, opens its detail on «Sí» and does not go on until it is answered', async () => {
    api()
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /No patológicos/ }))

    expect(screen.getByText('Hábitos del paciente.')).toBeInTheDocument()
    const smoking = screen.getByRole('radiogroup', { name: '¿Fuma?' })
    expect(screen.getByRole('radiogroup', { name: '¿Convive con personas que fuman?' })).toBeInTheDocument()
    expect(screen.queryByLabelText('¿Cuántos por día?')).not.toBeInTheDocument()

    await user.click(within(smoking).getByRole('radio', { name: 'Sí' }))
    expect(screen.getByLabelText('¿Cuántos por día?')).toHaveAttribute('type', 'number')
    expect(screen.getByLabelText('Años de consumo o exposición')).toBeInTheDocument()
    await user.click(
      within(screen.getByRole('radiogroup', { name: '¿Consume alcohol?' })).getByRole('radio', { name: 'No' }),
    )

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByRole('button', { name: /No patológicos/ })).toHaveAttribute('aria-current', 'step')
    expect(smoking).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('radiogroup', { name: '¿Convive con personas que fuman?' })).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(screen.getByRole('radiogroup', { name: '¿Consume alcohol?' })).not.toHaveAttribute('aria-invalid', 'true')

    await user.type(screen.getByLabelText('¿Cuántos por día?'), '3')
    await user.click(
      within(screen.getByRole('radiogroup', { name: '¿Convive con personas que fuman?' })).getByRole('radio', {
        name: 'No',
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByRole('button', { name: /^3Patológicos/ })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('radiogroup', { name: '¿Ha tenido hospitalizaciones?' })).toBeInTheDocument()
  })

  it('S3: shows the light and skin items in two columns with their «Especifique»', async () => {
    api()
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /Luz y medicamentos/ }))
    for (const item of ['Fototerapia', 'Luces LED', 'Sulfonamida', 'Tetraciclina', 'Fenotiazina'])
      expect(screen.getByRole('radiogroup', { name: item })).toBeInTheDocument()
    expect(screen.getByLabelText('Especifique')).toHaveAttribute('placeholder', 'Dosis, fecha o tratamiento')

    await user.click(screen.getByRole('button', { name: /Enfermedades de la piel/ }))
    for (const item of [
      'Acné',
      'Psoriasis',
      'Dermatitis',
      'Herpes',
      'Alergias en la piel',
      'Impétigo',
      'Cáncer de piel',
    ])
      expect(screen.getByRole('radiogroup', { name: item })).toBeInTheDocument()
  })

  it('S8: «Guardar y salir» keeps the progress as a draft and goes back to the file', async () => {
    const fetchMock = api()
    const user = userEvent.setup()
    const { router } = renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('checkbox', { name: 'Diabetes: Madre' }))
    await user.click(screen.getByRole('button', { name: /No patológicos/ }))
    await user.click(within(screen.getByRole('radiogroup', { name: '¿Fuma?' })).getByRole('radio', { name: 'Sí' }))
    await user.type(screen.getByLabelText('¿Cuántos por día?'), '3')

    await user.click(screen.getByRole('button', { name: 'Guardar y salir' }))

    expect(await screen.findByText('Avance guardado')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/pacientes/7')
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(sentDocument(put?.[1])).toEqual({
      data: {
        type: 'clinical-histories',
        attributes: {
          answers: {
            hereditary: { diabetes: ['mother'] },
            questions: { smoking: { answer: 'yes', details: { per_day: '3' } } },
          },
          complete: false,
        },
      },
    })
  })

  it('S8: «Continuar» opens a paused history with its answers', async () => {
    api(
      historyDocument({
        status: 'draft',
        answers: { hereditary: { hypertension: ['nobody'] }, questions: { alcohol: { answer: 'no' } } },
        signed: false,
        captured_by: null,
        completed_on: null,
      }),
    )
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    expect(await screen.findByRole('checkbox', { name: 'Hipertensión: Nadie' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: /No patológicos/ }))
    expect(
      within(screen.getByRole('radiogroup', { name: '¿Consume alcohol?' })).getByRole('radio', { name: 'No' }),
    ).toBeChecked()
  })

  it('S8 (assumed message): stays on the history when the progress could not be saved', async () => {
    mockApi((url, init) => {
      const path = pathOf(url)
      if (path === '/api/me') return { status: 200, body: meDocument(me) }
      if (path === '/api/clients/7') return { status: 200, body: clientDocument(lucia) }
      if (path === historyUrl && init?.method === 'PUT') return { status: 500 }
      if (path === historyUrl) return { status: 200, body: { data: null } }
      return undefined
    })
    const user = userEvent.setup()
    const { router } = renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: 'Guardar y salir' }))

    expect(await screen.findByText('No pudimos guardar la historia. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/pacientes/7/historia')
  })

  it('S8: «Datos personales» shows the client data without leaving the history', async () => {
    api()
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: 'Datos personales' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Datos personales' }))
    expect(dialog.getByText('Contadora')).toBeInTheDocument()
    expect(dialog.queryByRole('link', { name: 'Abrir expediente' })).not.toBeInTheDocument()
  })

  it('S4: leaves the gynecological section out for a man', async () => {
    api({ data: null }, clientFixture({ id: 7, name: 'Iván Franco', sex: 'male' }))
    renderApp('/pacientes/7/historia')
    const nav = within(await screen.findByRole('navigation', { name: 'Secciones de la historia clínica' }))
    expect(nav.getAllByRole('button').map((button) => button.textContent)).toEqual([
      '1Heredofamiliares',
      '2No patológicos',
      '3Patológicos',
      '4Luz y medicamentos',
      '5Enfermedades de la piel',
      '6Médico estéticos',
      '7Motivo de consulta',
      '8Valoración médica',
      '9Revisión y firma',
    ])
  })

  it('S4: asks first whether the gynecological section is answered, and only then its data', async () => {
    const fetchMock = api()
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /Ginecoobstétricos/ }))
    expect(
      screen.getByText('Son preguntas íntimas: hazlas en privado. El paciente puede no contestarlas.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByText('Completa este dato.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Menarca (edad)')).not.toBeInTheDocument()

    await user.click(screen.getByRole('combobox', { name: '¿Se contesta esta sección?' }))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Sí',
      'No aplica',
      'Prefiere no contestar',
    ])
    await user.click(screen.getByRole('option', { name: 'Sí' }))
    for (const label of [
      'Menarca (edad)',
      'Última menstruación',
      'Ritmo',
      'IVSA (edad)',
      'Parejas sexuales',
      'Gestas (G)',
      'Partos (P)',
      'Abortos (A)',
      'Cesáreas (C)',
      'Última citología',
      'Resultado',
      'Método de planificación actual',
    ])
      expect(screen.getByLabelText(label)).toBeInTheDocument()
    expect(screen.getByLabelText('Ritmo')).toHaveAttribute('placeholder', '28 x 4')
    await user.type(screen.getByLabelText('Menarca (edad)'), '12')
    await user.click(screen.getByRole('combobox', { name: 'Dismenorrea' }))
    await user.click(screen.getByRole('option', { name: 'No' }))
    for (const label of ['Ciclos regulares', 'Polimenorrea', 'Hipermenorrea'])
      expect(screen.getByRole('combobox', { name: label })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByRole('button', { name: /Médico estéticos/ })).toHaveAttribute('aria-current', 'step')
    await user.click(screen.getByRole('button', { name: 'Guardar y salir' }))
    await screen.findByText('Avance guardado')
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(sentDocument(put?.[1])).toMatchObject({
      data: { attributes: { answers: { gyneco: { answered: 'yes', menarche: '12', dysmenorrhea: 'no' } } } },
    })
  })

  it('S3: asks the aesthetic treatments with product, month and zone, and the filler kind as a choice', async () => {
    api()
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /Médico estéticos/ }))
    expect(screen.getByText('Tratamientos estéticos que ya se haya hecho, aquí o en otro lugar.')).toBeInTheDocument()
    const fillers = screen.getByRole('radiogroup', { name: '¿Se ha aplicado rellenos?' })
    await user.click(within(fillers).getByRole('radio', { name: 'Sí' }))

    await user.click(screen.getByRole('combobox', { name: 'Facial o corporal' }))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Facial', 'Corporal', 'Ambos'])
    await user.click(screen.getByRole('option', { name: 'Ambos' }))
    expect(screen.getByRole('combobox', { name: 'Facial o corporal' })).toHaveTextContent('Ambos')
    expect(screen.getAllByLabelText('Fecha')[0]).toHaveAttribute('type', 'month')
    await user.click(
      within(screen.getByRole('radiogroup', { name: '¿Se ha hecho láser?' })).getByRole('radio', { name: 'Sí' }),
    )
    expect(screen.getByLabelText('Zona y tipo')).toBeInTheDocument()
  })

  it('S5: needs the reason for the visit in the client words', async () => {
    api()
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /Motivo de consulta/ }))
    expect(screen.getByText('Con las palabras del paciente.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByText('Completa este dato.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Motivo de consulta/ })).toHaveAttribute('aria-current', 'step')

    await user.type(screen.getByLabelText('¿Qué le gustaría atender o mejorar?'), 'Manchas en las mejillas')
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByRole('button', { name: /Valoración médica/ })).toHaveAttribute('aria-current', 'step')
  })

  it('S6: lets the assessment wait, and shows it done with diagnosis and plan', async () => {
    api()
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    const assessment = await screen.findByRole('button', { name: /Valoración médica/ })
    await user.click(assessment)
    expect(screen.getByText('La llena la médica. Puedes guardar la historia sin esta sección.')).toBeInTheDocument()
    expect(screen.getByLabelText('Peso (kg)')).toHaveAttribute('step', '0.1')
    expect(screen.getByLabelText('Talla (m)')).toHaveAttribute('step', '0.01')
    expect(screen.getByLabelText('TA')).toHaveAttribute('placeholder', '120/80')
    expect(screen.getByLabelText('FC')).toHaveAttribute('type', 'number')
    expect(screen.getByLabelText('Temp. (°C)')).toHaveAttribute('step', '0.1')
    expect(screen.getByLabelText('Exploración física')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Diagnóstico'), 'Melasma')
    expect(within(assessment).queryByLabelText('Completa')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Plan de tratamiento'), 'Peeling cada 15 días')
    expect(within(assessment).getByLabelText('Completa')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByRole('button', { name: /Revisión y firma/ })).toHaveAttribute('aria-current', 'step')
  })

  it('S7: reviews the answers as the design summarizes them, and warns the specialist', async () => {
    api(pausedWith(answered))
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /Revisión y firma/ }))
    expect(screen.getByText('Lean el resumen con calma antes de firmar.')).toBeInTheDocument()

    const warning = screen.getByText('Avisa a la especialista antes de atender').closest('[role="alert"]')
    expect(warning).toHaveTextContent('Enfermedades autoinmunes (Lupus), Fototerapia.')
    expect(screen.queryByText('Faltan datos')).not.toBeInTheDocument()

    const summary = within(screen.getByLabelText('Resumen de la historia clínica'))
    expect(summary.getByText('Manchas en las mejillas')).toBeInTheDocument()
    expect(summary.getByText('Diabetes: madre, abuelos paternos')).toBeInTheDocument()
    expect(summary.getByText('Cáncer (De hígado): padre')).toBeInTheDocument()
    expect(summary.getByText('Tabaquismo: 3 por día, 5 años')).toBeInTheDocument()
    expect(summary.getByText('Hospitalizaciones previas: 1 vez, may 2024')).toBeInTheDocument()
    expect(summary.getByText('Hace dos años')).toBeInTheDocument()
    expect(
      summary.getByText(/^Fumador pasivo, alcoholismo, enfermedades crónicas, medicación, obesidad,/),
    ).toBeInTheDocument()
    expect(summary.getByText('Prefiere no contestar')).toBeInTheDocument()
    expect(summary.getByText('Pendiente de la médica')).toBeInTheDocument()
  })

  it('S7: lists what is missing with a way to each section, and cannot be saved yet', async () => {
    api(pausedWith({ ...answered, reason: '', questions: { ...answered.questions, obesity: undefined } }))
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /Revisión y firma/ }))

    const missing = screen.getByText('Faltan datos').closest('[role="alert"]') as HTMLElement
    expect(
      within(missing)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Patológicos', 'Motivo de consulta'])
    expect(screen.getByRole('button', { name: 'Guardar historia clínica' })).toBeDisabled()

    await user.click(within(missing).getByRole('button', { name: 'Patológicos' }))
    expect(screen.getByRole('button', { name: /^3Patológicos/ })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('radiogroup', { name: '¿Obesidad?' })).toHaveAttribute('aria-invalid', 'true')
  })

  it('S7: completes the history once the client signs and confirms the summary', async () => {
    const pen = { beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(), clearRect: vi.fn() }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,FIRMA')
    const fetchMock = api(pausedWith(answered))
    const user = userEvent.setup()
    const { router } = renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /Revisión y firma/ }))
    const save = screen.getByRole('button', { name: 'Guardar historia clínica' })
    expect(save).toBeDisabled()
    expect(screen.getByText('Firma del paciente')).toBeInTheDocument()

    const pad = screen.getByLabelText('Área de firma')
    pad.setPointerCapture = vi.fn()
    fireEvent.pointerDown(pad, { clientX: 10, clientY: 10, pointerId: 1 })
    fireEvent.pointerMove(pad, { clientX: 40, clientY: 30, pointerId: 1 })
    fireEvent.pointerUp(pad, { pointerId: 1 })
    expect(save).toBeDisabled()
    await user.click(
      screen.getByRole('checkbox', { name: 'El paciente leyó el resumen y confirma que la información es correcta.' }),
    )
    expect(save).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Borrar' }))
    expect(save).toBeDisabled()
    fireEvent.pointerDown(pad, { clientX: 10, clientY: 10, pointerId: 1 })
    fireEvent.pointerMove(pad, { clientX: 40, clientY: 30, pointerId: 1 })
    fireEvent.pointerUp(pad, { pointerId: 1 })
    await user.click(save)

    expect(await screen.findByText('Historia clínica guardada')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/pacientes/7')
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(sentDocument(put?.[1])).toEqual({
      data: {
        type: 'clinical-histories',
        attributes: { answers: answered, complete: true, signature: 'data:image/png;base64,FIRMA', confirmed: true },
      },
    })
  })

  it('S7: asks for the signature again after leaving the review, since the pad starts blank', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
    } as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,FIRMA')
    api(pausedWith(answered))
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /Revisión y firma/ }))
    const pad = screen.getByLabelText('Área de firma')
    pad.setPointerCapture = vi.fn()
    fireEvent.pointerDown(pad, { clientX: 10, clientY: 10, pointerId: 1 })
    fireEvent.pointerMove(pad, { clientX: 40, clientY: 30, pointerId: 1 })
    fireEvent.pointerUp(pad, { pointerId: 1 })
    await user.click(screen.getByRole('checkbox', { name: /El paciente leyó el resumen/ }))

    await user.click(screen.getByRole('button', { name: 'Anterior' }))
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByRole('button', { name: 'Guardar historia clínica' })).toBeDisabled()
  })

  it('S7: asks for the signature and the confirmation again after jumping away from the review through the section nav', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
    } as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,FIRMA')
    api(pausedWith(answered))
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /Revisión y firma/ }))
    const pad = screen.getByLabelText('Área de firma')
    pad.setPointerCapture = vi.fn()
    fireEvent.pointerDown(pad, { clientX: 10, clientY: 10, pointerId: 1 })
    fireEvent.pointerMove(pad, { clientX: 40, clientY: 30, pointerId: 1 })
    fireEvent.pointerUp(pad, { pointerId: 1 })
    await user.click(screen.getByRole('checkbox', { name: /El paciente leyó el resumen/ }))
    expect(screen.getByRole('button', { name: 'Guardar historia clínica' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: /Motivo de consulta/ }))
    await user.click(screen.getByRole('button', { name: /Revisión y firma/ }))
    expect(screen.getByRole('button', { name: 'Guardar historia clínica' })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: /El paciente leyó el resumen/ })).not.toBeChecked()
  })

  it('S8: reopens a paused history whose cleared fields the API stored as null', async () => {
    api(
      pausedWith({
        questions: { smoking: { answer: 'yes', details: { per_day: null, years: '5' } } },
        gyneco: { answered: 'yes', rhythm: null },
        reason: null,
        assessment: { diagnosis: null },
      }),
    )
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /No patológicos/ }))
    expect(screen.getByLabelText('Años de consumo o exposición')).toHaveValue(5)
    await user.click(screen.getByRole('button', { name: /Revisión y firma/ }))
    expect(screen.getByText('Tabaquismo: 5 años')).toBeInTheDocument()
  })

  it('S7/S8: does not let a draft save race the completion', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
    } as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,FIRMA')
    const answeredApi = api(pausedWith(answered))
    let release: () => void = () => {}
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    const respond = answeredApi.getMockImplementation()!
    answeredApi.mockImplementation(async (input, init) => {
      if (init?.method === 'PUT') await pending
      return respond(input, init)
    })
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /Revisión y firma/ }))
    const pad = screen.getByLabelText('Área de firma')
    pad.setPointerCapture = vi.fn()
    fireEvent.pointerDown(pad, { clientX: 10, clientY: 10, pointerId: 1 })
    fireEvent.pointerMove(pad, { clientX: 40, clientY: 30, pointerId: 1 })
    fireEvent.pointerUp(pad, { pointerId: 1 })
    await user.click(screen.getByRole('checkbox', { name: /El paciente leyó el resumen/ }))

    await user.click(screen.getByRole('button', { name: 'Guardar historia clínica' }))
    expect(screen.getByRole('button', { name: 'Guardar y salir' })).toBeDisabled()
    release()
    expect(await screen.findByText('Historia clínica guardada')).toBeInTheDocument()
    expect(answeredApi.mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(1)
  })

  it('says the history could not be loaded, with a retry and a way back to the file (assumed message)', async () => {
    let fails = true
    const respond = api().getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) =>
      fails && pathOf(String(input)) === historyUrl ? new Response(null, { status: 500 }) : respond(input, init),
    )
    const user = userEvent.setup()
    const { router } = renderApp('/pacientes/7/historia')

    expect(await screen.findByText('No pudimos cargar la historia clínica. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver al expediente' })).toHaveAttribute('href', '/pacientes/7')
    fails = false
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('button', { name: /Revisión y firma/ })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/pacientes/7/historia')
  })

  it('stops every text answer at the length the server keeps', async () => {
    api(pausedWith(answered))
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    const nav = await screen.findByRole('navigation', { name: 'Secciones de la historia clínica' })

    const limits: Record<string, string> = {}
    for (const link of within(nav).getAllByRole('button')) {
      await user.click(link)
      for (const box of screen.queryAllByRole('textbox'))
        limits[box.id || box.getAttribute('aria-label') || ''] = box.getAttribute('maxlength') ?? 'none'
    }

    expect(Object.entries(limits).filter(([, limit]) => limit === 'none')).toEqual([])
    expect(limits['h-plan']).toBe('2000')
    expect(limits['h-reason']).toBe('5000')
  })

  it('takes the user to the answer the server rejected and says why', async () => {
    const respond = api(pausedWith(answered)).getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) =>
      init?.method === 'PUT'
        ? new Response(
            JSON.stringify(
              validationErrorDocument({ 'answers/assessment/plan': 'El plan de tratamiento es demasiado largo.' }),
            ),
            { status: 422 },
          )
        : respond(input, init),
    )
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    await user.click(await screen.findByRole('button', { name: 'Guardar y salir' }))

    expect(await screen.findByText('El plan de tratamiento es demasiado largo.')).toBeInTheDocument()
    expect(screen.getByText('Valoración médica', { selector: '[data-slot=card-title]' })).toBeInTheDocument()
    expect(screen.getByLabelText('Plan de tratamiento')).toHaveAttribute('aria-invalid', 'true')
  })

  it('locks the answers and the sections while the progress is being saved', async () => {
    let release: () => void = () => {}
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    const respond = api(pausedWith(answered)).getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (init?.method === 'PUT') await pending
      return respond(input, init)
    })
    const user = userEvent.setup()
    renderApp('/pacientes/7/historia')
    const nav = await screen.findByRole('navigation', { name: 'Secciones de la historia clínica' })
    await user.click(within(nav).getByRole('button', { name: /Motivo de consulta/ }))
    await user.click(screen.getByRole('button', { name: 'Guardar y salir' }))

    // Nothing changed now would be in what is being saved.
    expect(screen.getByLabelText(/¿Qué le gustaría atender o mejorar?/)).toBeDisabled()
    expect(within(nav).getByRole('button', { name: /Heredofamiliares/ })).toBeDisabled()
    release()
    expect(await screen.findByText('Avance guardado')).toBeInTheDocument()
  })

  it('starts the capture from the history as it is now, not as the file last saw it', async () => {
    let stored = pausedWith({ ...answered, reason: 'Manchas en las mejillas' })
    const respond = api().getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) =>
      pathOf(String(input)) === historyUrl && init?.method !== 'PUT'
        ? new Response(JSON.stringify(stored), { status: 200 })
        : respond(input, init),
    )
    const user = userEvent.setup()
    const { router } = renderApp('/pacientes/7')
    await screen.findByRole('region', { name: 'Historia clínica' })

    // Someone else saves this history meanwhile.
    stored = pausedWith({ ...answered, reason: 'Acné en la frente' })
    await router.navigate({ to: '/pacientes/$clientId/historia', params: { clientId: '7' } })
    const nav = await screen.findByRole('navigation', { name: 'Secciones de la historia clínica' })
    await user.click(within(nav).getByRole('button', { name: /Motivo de consulta/ }))

    expect(screen.getByLabelText(/¿Qué le gustaría atender o mejorar?/)).toHaveValue('Acné en la frente')
  })
})
