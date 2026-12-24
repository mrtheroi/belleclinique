import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clientDocument, clientFixture, meDocument, sentDocument } from '@/test/json-api'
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

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('clinical history capture', () => {
  it('S1/S8: shows the client, the sections of the form and starts on «Heredofamiliares»', async () => {
    api()
    renderApp('/clientes/7/historia')

    expect(await screen.findByRole('heading', { level: 1, name: 'Historia clínica' })).toBeInTheDocument()
    expect(await screen.findByText('Lucía Fernández, Mujer, 55 1234 5678')).toBeInTheDocument()
    expect(screen.getByText('Alergia: penicilina')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Expediente' })).toHaveAttribute('href', '/clientes/7')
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
    renderApp('/clientes/7/historia')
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
    renderApp('/clientes/7/historia')
    await user.click(await screen.findByRole('button', { name: /No patológicos/ }))

    expect(screen.getByText('Hábitos del cliente.')).toBeInTheDocument()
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
    renderApp('/clientes/7/historia')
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
    const { router } = renderApp('/clientes/7/historia')
    await user.click(await screen.findByRole('checkbox', { name: 'Diabetes: Madre' }))
    await user.click(screen.getByRole('button', { name: /No patológicos/ }))
    await user.click(within(screen.getByRole('radiogroup', { name: '¿Fuma?' })).getByRole('radio', { name: 'Sí' }))
    await user.type(screen.getByLabelText('¿Cuántos por día?'), '3')

    await user.click(screen.getByRole('button', { name: 'Guardar y salir' }))

    expect(await screen.findByText('Avance guardado')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/clientes/7')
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
    renderApp('/clientes/7/historia')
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
    const { router } = renderApp('/clientes/7/historia')
    await user.click(await screen.findByRole('button', { name: 'Guardar y salir' }))

    expect(await screen.findByText('No pudimos guardar la historia. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/clientes/7/historia')
  })

  it('S8: «Datos personales» shows the client data without leaving the history', async () => {
    api()
    const user = userEvent.setup()
    renderApp('/clientes/7/historia')
    await user.click(await screen.findByRole('button', { name: 'Datos personales' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Datos personales' }))
    expect(dialog.getByText('Contadora')).toBeInTheDocument()
    expect(dialog.queryByRole('link', { name: 'Abrir expediente' })).not.toBeInTheDocument()
  })
})
