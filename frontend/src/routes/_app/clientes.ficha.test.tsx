import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clientDocument, clientFixture, clientsDocument, meDocument } from '@/test/json-api'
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

function mockClientApi(client = lucia, user: Parameters<typeof meDocument>[0] = me) {
  return mockApi((url) => {
    if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(user) }
    if (pathOf(url) === `/api/clients/${client.id}/notes`) return { status: 200, body: notes }
    if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
    if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument([client]) }
    if (pathOf(url) === `/api/clients/${client.id}`) return { status: 200, body: clientDocument(client) }
    return undefined
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('client file', () => {
  it('opens from the clients list and shows the personal data with the age', async () => {
    mockClientApi()
    const user = userEvent.setup()
    renderApp('/clientes')

    await user.click(await screen.findByRole('link', { name: /Lucía Fernández Ortiz/ }))

    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    const data = screen.getByRole('region', { name: 'Datos personales' })
    const rows = within(data)
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent])
    expect(rows).toEqual([
      ['Edad', '36 años (14/05/1990)'],
      ['Estado civil', 'Casado(a)'],
      ['Profesión', 'Contadora'],
      ['Lengua', 'Español'],
      ['Religión', 'Católica'],
      ['Domicilio', 'Av. Juárez 120, Col. Centro'],
      ['Alergias', 'Penicilina'],
      ['Teléfono', '55 1234 5678'],
      ['Correo', 'lucia@example.com'],
      ['Fecha de registro', '23/12/2026'],
    ])
  })

  it('warns about the allergies at the top of the file', async () => {
    mockClientApi()
    renderApp('/clientes/2')

    expect(await screen.findByText('Alergia: Penicilina')).toBeInTheDocument()
  })

  it('shows no allergy warning when she has none', async () => {
    mockClientApi({ ...lucia, allergies: 'Ninguna' })
    renderApp('/clientes/2')

    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    expect(screen.queryByText(/^Alergia:/)).not.toBeInTheDocument()
  })

  it('leads to the clinical history from the file', async () => {
    mockClientApi()
    const user = userEvent.setup()
    renderApp('/clientes/2')

    await user.click(await screen.findByRole('link', { name: 'Llenar historia clínica' }))

    expect(await screen.findByRole('heading', { name: 'Historia clínica' })).toBeInTheDocument()
    expect(screen.getByText('Lucía Fernández Ortiz')).toBeInTheDocument()
  })

  it('lays the file out as in the design: header, tabs and the clinical history card', async () => {
    mockClientApi()
    const user = userEvent.setup()
    renderApp('/clientes/2')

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

    const history = screen.getByRole('region', { name: 'Historia clínica' })
    expect(within(history).getByText('Todavía no se captura')).toBeInTheDocument()
    expect(within(history).getByRole('link', { name: 'Llenar historia clínica' })).toHaveAttribute(
      'href',
      '/clientes/2/historia',
    )
    expect(screen.getByRole('region', { name: 'Datos personales' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Sesiones' }))
    expect(await screen.findByText('Todavía no hay sesiones registradas.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Fotos' }))
    expect(await screen.findByText('Todavía no hay fotos.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Consentimientos' }))
    expect(await screen.findByText('Todavía no hay consentimientos firmados.')).toBeInTheDocument()
  })

  it('shows the evolution notes, newest first, with their date and author', async () => {
    mockClientApi()
    renderApp('/clientes/2')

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
    renderApp('/clientes/2')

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
    renderApp('/clientes/2')

    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Notas de evolución' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/notes'))).toBe(false)
    cleanup()

    mockClientApi(lucia, { ...assistant, permissions: ['clients.view', 'records.view'] })
    renderApp('/clientes/2')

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
    renderApp('/clientes/2')

    const card = await screen.findByRole('region', { name: 'Notas de evolución' })
    const field = within(card).getByRole('textbox', { name: 'Nueva nota' })
    await user.type(field, 'Labios sin inflamación.')
    await user.click(within(card).getByRole('button', { name: 'Guardar nota' }))

    expect(await within(card).findByText('No pudimos guardar la nota. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(field).toHaveValue('Labios sin inflamación.')
    expect(screen.queryByText('Nota guardada')).not.toBeInTheDocument()
  })
})
