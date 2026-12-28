import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  appointmentsDocument,
  clientDocument,
  clientFixture,
  meDocument,
  sentDocument,
  validationErrorDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const assistant = (...permissions: string[]) => ({
  ...me,
  role: 'Asistente' as const,
  permissions: ['clients.view', ...permissions],
})

type Session = {
  id: string
  date: string
  status: 'in_progress' | 'finished'
  service_name: string
  specialist_name: string
  recorded: boolean
  revision: number
  lot: string | null
  dose: string | null
  note: string | null
}

const toxin: Session = {
  id: '31',
  date: '2026-10-06',
  status: 'finished',
  service_name: 'Toxina botulínica',
  specialist_name: 'Dra. Mariana Ortega',
  recorded: true,
  revision: 1,
  lot: 'L-2240',
  dose: '24 U',
  note: 'Frente y entrecejo.',
}
const peeling: Session = { ...toxin, id: '30', date: '2026-09-02', service_name: 'Peeling químico', lot: 'L-3188', dose: null, note: null }
const facial: Session = { ...toxin, id: '29', date: '2026-07-18', service_name: 'Limpieza facial', lot: null, dose: null, note: 'Zona T.' }
const today: Session = {
  ...toxin,
  id: '40',
  date: '2026-12-22',
  status: 'in_progress',
  service_name: 'Relleno de labios',
  recorded: false,
  revision: 0,
  lot: null,
  dose: null,
  note: null,
}

const resource = ({ id, ...attributes }: Session) => ({ id, type: 'treatment-sessions', attributes })

function mockSessions({
  sessions = [today, toxin, peeling, facial],
  user = me,
  list,
  save,
}: {
  sessions?: Session[]
  user?: Parameters<typeof meDocument>[0]
  list?: () => { status: number; body?: unknown } | undefined
  save?: () => { status: number; body?: unknown } | undefined
} = {}) {
  const stored = sessions.map((session) => ({ ...session }))
  return mockApi((url, init) => {
    const path = url.split('?')[0] ?? url
    if (path === '/api/me') return { status: 200, body: meDocument(user) }
    if (path === '/api/appointments') return { status: 200, body: appointmentsDocument([]) }
    if (path === '/api/clients/2') return { status: 200, body: clientDocument(clientFixture({ id: 2, name: 'Lucía Fernández' })) }
    if (path === '/api/clients/2/notes') return { status: 200, body: { data: [] } }
    if (path === '/api/clients/2/clinical-history') return { status: 200, body: { data: null } }
    if (path === '/api/clients/2/sessions') return list?.() ?? { status: 200, body: { data: stored.map(resource) } }
    const saving = path.match(/^\/api\/clients\/2\/sessions\/(\d+)$/)
    if (saving !== null && init?.method === 'PUT') {
      const refused = save?.()
      if (refused !== undefined) return refused
      const session = stored.find(({ id }) => id === saving[1])!
      const { attributes } = (sentDocument(init) as { data: { attributes: Partial<Session> } }).data
      // As the server does, a blank is nothing.
      Object.assign(session, {
        lot: attributes.lot || null,
        dose: attributes.dose || null,
        note: attributes.note || null,
        recorded: true,
        revision: session.revision + 1,
      })
      return { status: 200, body: { data: resource(session) } }
    }
    return undefined
  })
}

async function openTab(user: ReturnType<typeof userEvent.setup>) {
  renderApp('/pacientes/2')
  await user.click(await screen.findByRole('tab', { name: 'Sesiones' }))
}

const rowOf = async (service: string) => (await screen.findByRole('cell', { name: service })).closest('tr')!

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('sessions of a patient', () => {
  it('lists them as in the design, saying which one is under way or not captured yet', async () => {
    mockSessions({ user: assistant('records.view') })
    await openTab(userEvent.setup())

    const table = await screen.findByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Fecha', 'Servicio', 'Atendió', 'Lote y dosis', 'Nota'])
    expect(
      within(table)
        .getAllByRole('row')
        .slice(1)
        .map((row) =>
          within(row)
            .getAllByRole('cell')
            .map((cell) => cell.textContent),
        ),
    ).toEqual([
      ['22 dic 2026En curso', 'Relleno de labios', 'Dra. Mariana Ortega', 'Sin registrar', ''],
      ['6 oct 2026', 'Toxina botulínica', 'Dra. Mariana Ortega', 'L-2240, 24 U', 'Frente y entrecejo.'],
      ['2 sep 2026', 'Peeling químico', 'Dra. Mariana Ortega', 'L-3188', ''],
      ['18 jul 2026', 'Limpieza facial', 'Dra. Mariana Ortega', 'Sin producto con lote', 'Zona T.'],
    ])
  })

  it('captures what was applied and shows it on the row', async () => {
    const fetchMock = mockSessions()
    const user = userEvent.setup()
    await openTab(user)

    await user.click(within(await rowOf('Relleno de labios')).getByRole('button', { name: 'Registrar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Registrar sesión' })
    expect(within(dialog).getByText('Relleno de labios, 22 dic 2026')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('Lote'), 'L-1870')
    await user.type(within(dialog).getByLabelText('Dosis'), '1 ml')
    await user.type(within(dialog).getByLabelText('Nota'), 'Sin inflamación.')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar sesión' }))

    expect(await screen.findByText('Sesión registrada')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('cell', { name: 'L-1870, 1 ml' })).toBeInTheDocument()
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(put?.[0]).toBe('/api/clients/2/sessions/40')
    expect(sentDocument(put?.[1])).toEqual({
      data: { type: 'treatment-sessions', id: '40', attributes: { lot: 'L-1870', dose: '1 ml', note: 'Sin inflamación.', revision: 0 } },
    })
  })

  it('corrects a captured one starting from what it says', async () => {
    mockSessions()
    const user = userEvent.setup()
    await openTab(user)

    await user.click(within(await rowOf('Toxina botulínica')).getByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar sesión' })
    expect(within(dialog).getByLabelText('Lote')).toHaveValue('L-2240')
    expect(within(dialog).getByLabelText('Nota')).toHaveValue('Frente y entrecejo.')
    await user.clear(within(dialog).getByLabelText('Dosis'))
    await user.type(within(dialog).getByLabelText('Dosis'), '20 U')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('Sesión actualizada')).toBeInTheDocument()
    expect(await screen.findByRole('cell', { name: 'L-2240, 20 U' })).toBeInTheDocument()
  })

  it('offers only what the role may do', async () => {
    mockSessions({ user: assistant('records.view', 'records.create') })
    await openTab(userEvent.setup())

    expect(within(await rowOf('Relleno de labios')).getByRole('button', { name: 'Registrar' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
  })

  it('leaves the clinical tabs out for people who cannot see the clinical records', async () => {
    const fetchMock = mockSessions({ user: assistant() })
    renderApp('/pacientes/2')

    expect(await screen.findByRole('tab', { name: 'Ficha' })).toBeInTheDocument()
    for (const name of ['Sesiones', 'Fotos', 'Consentimientos']) {
      expect(screen.queryByRole('tab', { name })).not.toBeInTheDocument()
    }
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/sessions'))).toBe(false)
  })

  it('shows what the server refuses on its field, and says when it could not be saved', async () => {
    let answer: { status: number; body?: unknown } = {
      status: 422,
      body: validationErrorDocument({ note: 'Escribe el lote, la dosis o una nota.' }),
    }
    mockSessions({ save: () => answer })
    const user = userEvent.setup()
    await openTab(user)
    await user.click(within(await rowOf('Relleno de labios')).getByRole('button', { name: 'Registrar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Registrar sesión' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar sesión' }))

    expect(await within(dialog).findByText('Escribe el lote, la dosis o una nota.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nota')).toBeInvalid()

    answer = { status: 500 }
    await user.click(within(dialog).getByRole('button', { name: 'Guardar sesión' }))
    expect(await within(dialog).findByText('No pudimos guardar la sesión. Inténtalo de nuevo.')).toBeInTheDocument()
  })

  it('says that someone else saved it meanwhile, and shows what they wrote once closed', async () => {
    const conflict = 'Alguien más guardó esta sesión mientras la capturabas. Ciérrala y revisa lo que anotó.'
    const captured = { ...today, recorded: true, revision: 1, lot: 'L-9000' }
    let taken = false
    mockSessions({
      list: () => (taken ? { status: 200, body: { data: [resource(captured)] } } : undefined),
      save: () => {
        taken = true
        return { status: 422, body: validationErrorDocument({ revision: conflict }) }
      },
    })
    const user = userEvent.setup()
    await openTab(user)
    await user.click(within(await rowOf('Relleno de labios')).getByRole('button', { name: 'Registrar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Registrar sesión' })
    await user.type(within(dialog).getByLabelText('Nota'), 'Sin molestias.')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar sesión' }))

    expect(await within(dialog).findByText(conflict)).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nota')).toHaveValue('Sin molestias.')
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('cell', { name: 'L-9000' })).toBeInTheDocument()
    expect(within(await rowOf('Relleno de labios')).getByRole('button', { name: 'Editar' })).toBeInTheDocument()
  })

  it('shows what was saved even when the list cannot be asked again', async () => {
    let fails = false
    mockSessions({
      list: () => (fails ? { status: 500 } : undefined),
      save: () => {
        fails = true
        return undefined
      },
    })
    const user = userEvent.setup()
    await openTab(user)
    await user.click(within(await rowOf('Relleno de labios')).getByRole('button', { name: 'Registrar' }))
    await user.type(await screen.findByLabelText('Lote'), 'L-1870')
    await user.click(screen.getByRole('button', { name: 'Guardar sesión' }))

    expect(await screen.findByRole('cell', { name: 'L-1870' })).toBeInTheDocument()
  })

  it('keeps the dialog open until its save answers', async () => {
    let release: () => void = () => {}
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    const respond = mockSessions().getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (init?.method === 'PUT') await pending
      return respond(input, init)
    })
    const user = userEvent.setup()
    await openTab(user)
    await user.click(within(await rowOf('Relleno de labios')).getByRole('button', { name: 'Registrar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Registrar sesión' })
    await user.type(within(dialog).getByLabelText('Lote'), 'L-1870')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar sesión' }))

    expect(within(dialog).getByLabelText('Lote')).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Registrar sesión' })).toBeInTheDocument()
    release()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('says when they could not be loaded, and lets them be asked again', async () => {
    let fails = true
    mockSessions({ list: () => (fails ? { status: 500 } : undefined) })
    const user = userEvent.setup()
    await openTab(user)

    expect(await screen.findByText('No pudimos cargar las sesiones.')).toBeInTheDocument()
    fails = false
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('cell', { name: 'Toxina botulínica' })).toBeInTheDocument()
  })
})
