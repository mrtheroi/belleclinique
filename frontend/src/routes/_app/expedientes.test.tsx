import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clientFixture, clientsDocument, meDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const clients = [
  clientFixture({
    id: 1,
    name: 'Ana López',
    has_allergies: true,
    allergies: 'Penicilina',
    clinical_history_status: 'complete',
    photos_consent_signed: true,
    visits_count: 4,
    last_visit_on: '2026-12-22',
  }),
  clientFixture({ id: 2, name: 'Berta Ruiz', clinical_history_status: 'draft', photos_consent_signed: false }),
  clientFixture({
    id: 3,
    name: 'Carla Soto',
    has_allergies: null,
    clinical_history_status: null,
    photos_consent_signed: false,
  }),
]

type Answer = { status: number; body?: unknown } | undefined

const paramsOf = (url: string) => new URL(url, 'http://localhost').searchParams

function mockRecords({
  user = {},
  pending = 2,
  list = () => ({ status: 200, body: clientsDocument(clients) }),
}: { user?: object; pending?: number; list?: (params: URLSearchParams) => Answer } = {}) {
  return mockApi((url) => {
    if (url.startsWith('/api/me')) return { status: 200, body: meDocument({ ...me, ...user }) }
    if (!url.startsWith('/api/clients?')) return undefined
    return paramsOf(url).get('filter[clinical_history]') === 'incomplete'
      ? { status: 200, body: clientsDocument([], { total: pending }) }
      : list(paramsOf(url))
  })
}

async function rows() {
  const table = await screen.findByRole('table')
  return within(table)
    .getAllByRole('row')
    .map((row) => within(row).queryAllByRole('cell').map((cell) => cell.textContent))
    .slice(1)
}

afterEach(() => vi.unstubAllGlobals())

describe('records screen', () => {
  it('lists the records with the columns of the design and how many histories are pending', async () => {
    mockRecords()
    renderApp('/expedientes')

    expect(await screen.findByRole('heading', { name: 'Expedientes clínicos' })).toBeInTheDocument()
    expect(await screen.findByText('2 historias clínicas por completar')).toBeInTheDocument()
    expect(await rows()).toEqual([
      ['ALAna López', 'Completa', 'Penicilina', 'Al día', '22 dic 2026', '4'],
      ['BRBerta Ruiz', 'Continuar', 'Ninguna', '1 por firmar', 'Primera visita', '0'],
      ['CSCarla Soto', 'Capturar', 'Sin preguntar', '1 por firmar', 'Primera visita', '0'],
    ])
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Paciente',
      'Historia clínica',
      'Alergias',
      'Consentimientos',
      'Última visita',
      'Visitas',
    ])
  })

  it('says it in singular when only one is pending', async () => {
    mockRecords({ pending: 1 })
    renderApp('/expedientes')

    expect(await screen.findByText('1 historia clínica por completar')).toBeInTheDocument()
  })

  it('leads to the file of the patient and to the capture of her history', async () => {
    mockRecords()
    renderApp('/expedientes')

    expect(await screen.findByRole('link', { name: 'Berta Ruiz' })).toHaveAttribute('href', '/pacientes/2')
    expect(screen.getByRole('link', { name: 'Continuar la historia clínica de Berta Ruiz' })).toHaveAttribute(
      'href',
      '/pacientes/2/historia',
    )
  })

  it('only says a history is pending to who cannot capture it', async () => {
    mockRecords({ user: { role: 'Asistente', permissions: ['clients.view', 'records.view'] } })
    renderApp('/expedientes')

    expect((await rows()).map((cells) => cells[1])).toEqual(['Completa', 'Pendiente', 'Pendiente'])
  })

  it('is closed to who cannot see the records, instead of calling pending what it does not know', async () => {
    const fetchMock = mockRecords({ user: { role: 'Asistente', permissions: ['clients.view'] } })
    renderApp('/expedientes')

    expect(await screen.findByText('No tienes acceso a esta pantalla.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).startsWith('/api/clients'))).toBe(false)
  })

  it('finds a patient by name or phone without changing how many histories are pending', async () => {
    const fetchMock = mockRecords({
      list: (params) => ({
        status: 200,
        body: clientsDocument(params.get('filter[search]') === 'nadie' ? [] : clients),
      }),
    })
    const user = userEvent.setup()
    renderApp('/expedientes')
    await user.type(await screen.findByRole('searchbox', { name: 'Buscar por nombre o teléfono' }), 'nadie')

    expect(await screen.findByText(/Nadie coincide con “nadie”/)).toBeInTheDocument()
    expect(screen.getByText('2 historias clínicas por completar')).toBeInTheDocument()
    const pending = fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('clinical_history'))
    expect(pending.every((url) => !paramsOf(url).has('filter[search]'))).toBe(true)
  })

  it('goes through the pages', async () => {
    const fetchMock = mockRecords({
      list: (params) => ({
        status: 200,
        body: clientsDocument(clients, { current_page: Number(params.get('page[number]')), last_page: 2 }),
      }),
    })
    const user = userEvent.setup()
    renderApp('/expedientes')
    await user.click(
      within(await screen.findByRole('navigation', { name: 'Páginas de expedientes' })).getByRole('button', {
        name: /siguiente/i,
      }),
    )

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => paramsOf(String(url)).get('page[number]') === '2')).toBe(true),
    )
  })

  it('says so when the list cannot be loaded', async () => {
    mockRecords({ list: () => ({ status: 403 }) })
    renderApp('/expedientes')

    expect(await screen.findByRole('heading', { name: 'Expedientes clínicos' })).toBeInTheDocument()
    expect(await screen.findByText('No tienes acceso a esta pantalla.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
