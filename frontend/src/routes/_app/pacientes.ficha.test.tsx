import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  type AppointmentFixture,
  appointmentsDocument,
  clientDocument,
  clientFixture,
  clientsDocument,
  meDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const lucia = clientFixture({
  id: 2,
  name: 'Lucía Fernández Ortiz',
  birth_date: '1990-05-14',
  age: 36,
  marital_status: 'married',
  occupation: 'Contadora',
  language: 'Español',
  religion: 'Católica',
  address: 'Av. Juárez 120, Col. Centro',
  has_allergies: true,
  allergies: 'Penicilina',
  phone: '5512345678',
  email: 'lucia@example.com',
  registered_on: '2026-12-23',
})

function pathOf(url: string): string {
  return url.split('?')[0] ?? url
}

const notes = {
  data: [
    {
      type: 'client-notes',
      id: '8',
      attributes: { body: 'Sin irritación. Valorar labios.', author_name: 'Paola Ríos', written_on: '2026-12-22' },
    },
    {
      type: 'client-notes',
      id: '3',
      attributes: { body: 'Piel hidratada.', author_name: 'Adriana Belmonte', written_on: '2026-11-24' },
    },
  ],
}

function mockClientApi(
  client = lucia,
  user: Parameters<typeof meDocument>[0] = me,
  appointments: AppointmentFixture[] = [],
) {
  return mockApi((url) => {
    if (pathOf(url) === '/api/appointments') return { status: 200, body: appointmentsDocument(appointments) }
    if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(user) }
    if (pathOf(url) === `/api/clients/${client.id}/sessions`) return { status: 200, body: { data: [] } }
    if (pathOf(url) === `/api/clients/${client.id}/photos`) return { status: 200, body: { data: [] } }
    if (pathOf(url) === `/api/clients/${client.id}/consents`) return { status: 200, body: { data: [] } }
    if (pathOf(url) === `/api/clients/${client.id}/notes`) return { status: 200, body: notes }
    if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
    if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument([client]) }
    if (pathOf(url) === `/api/clients/${client.id}`) return { status: 200, body: clientDocument(client) }
    if (pathOf(url) === `/api/clients/${client.id}/clinical-history`) return { status: 200, body: { data: null } }
    return undefined
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('client file', () => {
  it('shows her appointment of today: time, state, service and who attends her', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // Tuesday 22 December 2026, 12:20 at the clinic.
    vi.setSystemTime(new Date('2026-12-22T18:20:00Z'))
    const appointment: AppointmentFixture = {
      id: 31,
      date: '2026-12-22',
      starts_at: '15:00',
      ends_at: '16:00',
      duration_minutes: 60,
      price: 950,
      status: 'confirmed',
      client_id: 2,
      client_name: lucia.name,
      service_id: 2,
      service_name: 'Limpieza facial',
      area: 'facial',
      specialist_id: 11,
      specialist_name: 'Mariana Ortega',
      room: 'Cabina 3',
    }
    const otherPatient = {
      ...appointment,
      id: 30,
      starts_at: '10:00',
      ends_at: '11:00',
      client_id: 1,
      client_name: 'Ana López',
    }
    const fetchMock = mockClientApi(lucia, me, [otherPatient, appointment])
    renderApp('/pacientes/2')

    const today = await screen.findByRole('region', { name: 'Cita de hoy' })
    expect(await within(today).findByText('15:00')).toBeInTheDocument()
    expect(today).toHaveTextContent('15:00ConfirmadaLimpieza facialMariana Ortega')
    const dayCall = fetchMock.mock.calls
      .map(([input]) => String(input))
      .find((url) => pathOf(url) === '/api/appointments')
    expect(new URL(dayCall ?? '', 'http://localhost').searchParams.get('date')).toBe('2026-12-22')

    cleanup()
    const specialist = {
      id: 11,
      name: 'Mariana Ortega',
      email: 'mariana@belleclinique.test',
      role: 'Especialista' as const,
      permissions: ['clients.view', 'appointments.view'],
    }
    mockClientApi(lucia, specialist, [appointment])
    renderApp('/pacientes/2')
    const hers = await screen.findByRole('region', { name: 'Cita de hoy' })
    expect(await within(hers).findByText('15:00')).toBeInTheDocument()
    expect(hers).toHaveTextContent('15:00ConfirmadaLimpieza facial')
    expect(within(hers).queryByText('Mariana Ortega')).not.toBeInTheDocument()
    vi.useRealTimers()
  })

  it("leaves today's appointment out for people who cannot see the agenda", async () => {
    const fetchMock = mockClientApi(lucia, { ...me, role: 'Asistente', permissions: ['clients.view'] })
    renderApp('/pacientes/2')

    expect(await screen.findByRole('heading', { name: lucia.name })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Cita de hoy' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input]) => pathOf(String(input)) === '/api/appointments')).toBe(false)
  })

  it('opens the personal data from the file, without a link back to the file', async () => {
    mockClientApi()
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    await user.click(await screen.findByRole('button', { name: 'Datos personales' }))

    const dialog = await screen.findByRole('dialog', { name: 'Datos personales' })
    expect(within(dialog).getByText('36 años, 14 may 1990')).toBeInTheDocument()
    expect(within(dialog).queryByRole('link', { name: 'Abrir expediente' })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('link', { name: 'Capturar historia clínica' })).not.toBeInTheDocument()
  })

  it('warns about the allergies at the top of the file', async () => {
    mockClientApi()
    renderApp('/pacientes/2')

    expect(await screen.findByText('Alergia: Penicilina')).toBeInTheDocument()
  })

  it('shows no allergy warning when she has none', async () => {
    mockClientApi({ ...lucia, has_allergies: false, allergies: null })
    renderApp('/pacientes/2')

    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    expect(screen.queryByText(/^Alergia:/)).not.toBeInTheDocument()
  })

  it('leads to the clinical history from the file', async () => {
    mockClientApi()
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    await user.click(await screen.findByRole('link', { name: 'Capturar' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Historia clínica' })).toBeInTheDocument()
    expect(screen.getByText(/^Lucía Fernández Ortiz, Mujer/)).toBeInTheDocument()
  })

  it('lays the file out as in the design: header, tabs and the clinical history card', async () => {
    mockClientApi()
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    expect(screen.getByText('55 1234 5678, lucia@example.com')).toBeInTheDocument()
    expect(screen.getAllByText('LF').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Ficha',
      'Sesiones',
      'Fotos',
      'Consentimientos',
    ])
    expect(screen.getByRole('tab', { name: 'Ficha' })).toHaveAttribute('aria-selected', 'true')

    const history = await screen.findByRole('region', { name: 'Historia clínica' })
    expect(within(history).getByText('Todavía no se captura')).toBeInTheDocument()
    expect(within(history).getByRole('link', { name: 'Capturar' })).toHaveAttribute('href', '/pacientes/2/historia')
    const today = screen.getByRole('region', { name: 'Cita de hoy' })
    expect(within(today).getByText('No tiene cita hoy.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Datos personales' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Sesiones' }))
    expect(await screen.findByText('Todavía no hay sesiones registradas.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Fotos' }))
    expect(await screen.findByText('Todavía no hay fotos.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Consentimientos' }))
    expect(await screen.findByText('Por firmar')).toBeInTheDocument()
  })

  it('shows the evolution notes, newest first, with their date and author', async () => {
    mockClientApi()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Notas de evolución' })
    expect(await within(card).findByText('Sin irritación. Valorar labios.')).toBeInTheDocument()
    expect(
      within(card)
        .getAllByRole('article')
        .map((note) => note.textContent),
    ).toEqual([
      'Sin irritación. Valorar labios.22 dic 2026, Paola Ríos',
      'Piel hidratada.24 nov 2026, Adriana Belmonte',
    ])
  })

  it('writes an evolution note and shows it on top', async () => {
    let saved = notes.data
    const fetchMock = mockApi((url, init) => {
      if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
      if (pathOf(url) === '/api/clients/2') return { status: 200, body: clientDocument(lucia) }
      if (pathOf(url) === '/api/clients/2/notes' && init?.method === 'POST') {
        const note = {
          type: 'client-notes',
          id: '9',
          attributes: { body: 'Labios sin inflamación.', author_name: 'Adriana Belmonte', written_on: '2026-12-23' },
        }
        saved = [note, ...saved]
        return { status: 201, body: { data: note } }
      }
      if (pathOf(url) === '/api/clients/2/notes') return { status: 200, body: { data: saved } }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Notas de evolución' })
    const save = within(card).getByRole('button', { name: 'Guardar nota' })
    expect(save).toBeDisabled()
    const field = within(card).getByRole('textbox', { name: 'Nueva nota' })
    expect(field).toHaveAttribute('placeholder', 'Qué se hizo, cómo reaccionó y qué sigue')
    await user.type(field, '  Labios sin inflamación.  ')
    await user.click(save)

    expect(await screen.findByText('Nota guardada')).toBeInTheDocument()
    expect(await within(card).findByText('23 dic 2026, Adriana Belmonte')).toBeInTheDocument()
    expect(within(card).getAllByRole('article')[0]).toHaveTextContent('Labios sin inflamación.')
    expect(field).toHaveValue('')
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      data: { type: 'client-notes', attributes: { body: 'Labios sin inflamación.' } },
    })
  })

  it('shows the notes only with records.view and the form only with records.create', async () => {
    const assistant = { ...me, role: 'Asistente' as const, permissions: ['clients.view'] }
    const fetchMock = mockClientApi(lucia, assistant)
    renderApp('/pacientes/2')

    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Notas de evolución' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/notes'))).toBe(false)
    cleanup()

    mockClientApi(lucia, { ...assistant, permissions: ['clients.view', 'records.view'] })
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Notas de evolución' })
    expect(await within(card).findByText('Piel hidratada.')).toBeInTheDocument()
    expect(within(card).queryByRole('textbox', { name: 'Nueva nota' })).not.toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: 'Guardar nota' })).not.toBeInTheDocument()
  })

  it('keeps the note and says so when it could not be saved', async () => {
    mockApi((url, init) => {
      if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
      if (pathOf(url) === '/api/clients/2') return { status: 200, body: clientDocument(lucia) }
      if (pathOf(url) === '/api/clients/2/notes')
        return init?.method === 'POST' ? { status: 500 } : { status: 200, body: notes }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Notas de evolución' })
    const field = within(card).getByRole('textbox', { name: 'Nueva nota' })
    await user.type(field, 'Labios sin inflamación.')
    await user.click(within(card).getByRole('button', { name: 'Guardar nota' }))

    expect(await within(card).findByText('No pudimos guardar la nota. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(field).toHaveValue('Labios sin inflamación.')
    expect(screen.queryByText('Nota guardada')).not.toBeInTheDocument()
  })

  it('says the evolution notes could not be loaded, and lets them be asked again (assumed message)', async () => {
    let fails = true
    mockApi((url) => {
      if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
      if (pathOf(url) === `/api/clients/${lucia.id}`) return { status: 200, body: clientDocument(lucia) }
      if (pathOf(url) === `/api/clients/${lucia.id}/clinical-history`) return { status: 200, body: { data: null } }
      if (pathOf(url) === `/api/clients/${lucia.id}/notes`)
        return fails ? { status: 500 } : { status: 200, body: notes }
      return undefined
    })
    const user = userEvent.setup()
    renderApp(`/pacientes/${lucia.id}`)
    const card = within(await screen.findByRole('region', { name: 'Notas de evolución' }))

    expect(await card.findByText('No pudimos cargar las notas.')).toBeInTheDocument()
    fails = false
    await user.click(card.getByRole('button', { name: 'Reintentar' }))
    expect(card.queryByText('No pudimos cargar las notas.')).not.toBeInTheDocument()
  })

  it('keeps what was typed while a note was being saved', async () => {
    let release: () => void = () => {}
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    const respond = mockClientApi().getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (init?.method === 'POST') {
        await pending
        const note = {
          type: 'client-notes',
          id: '9',
          attributes: { body: 'Labios sin inflamación.', author_name: 'Adriana Belmonte', written_on: '2026-12-23' },
        }
        return new Response(JSON.stringify({ data: note }), { status: 201 })
      }
      return respond(input, init)
    })
    const user = userEvent.setup()
    renderApp(`/pacientes/${lucia.id}`)
    const card = within(await screen.findByRole('region', { name: 'Notas de evolución' }))
    const field = card.getByRole('textbox', { name: 'Nueva nota' })
    await user.type(field, 'Labios sin inflamación.')
    await user.click(card.getByRole('button', { name: 'Guardar nota' }))
    await user.type(field, ' Revisar en 15 días.')

    release()
    expect(await screen.findByText('Nota guardada')).toBeInTheDocument()
    expect(field).toHaveValue('Labios sin inflamación. Revisar en 15 días.')
  })
})
