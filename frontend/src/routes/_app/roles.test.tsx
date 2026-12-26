import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { catalogDocument, meDocument, type RoleFixture, roleDocument, rolesDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const everyPermission = catalogDocument.data.flatMap((module) =>
  (module.attributes.actions as string[]).map((action) => `${module.id}.${action}`),
)
const administrator: RoleFixture = { id: 1, name: 'Administración', permissions: everyPermission, users_count: 1 }
const assistant: RoleFixture = {
  id: 2,
  name: 'Asistente',
  permissions: ['clients.view', 'sales.view', 'sales.create'],
  users_count: 2,
}

type Handler = Parameters<typeof mockApi>[0]

function mockRolesApi(extra: Handler = () => undefined) {
  return mockApi((url, init) => {
    const handled = extra(url, init)
    if (handled !== undefined) return handled
    if (url.startsWith('/api/me')) return { status: 200, body: meDocument(me) }
    if (url === '/api/roles') return { status: 200, body: rolesDocument([administrator, assistant]) }
    if (url === '/api/permissions') return { status: 200, body: catalogDocument }
    return undefined
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('roles screen', () => {
  it('shows the permissions of the assistant role module by module', async () => {
    mockRolesApi()
    renderApp('/roles')

    expect(await screen.findByRole('heading', { name: 'Roles y permisos' })).toBeInTheDocument()
    expect(
      screen.getByText('Los cambios se aplican al momento en el menú y los botones de cada persona.'),
    ).toBeInTheDocument()
    expect(await screen.findByRole('tab', { name: 'Administración (1)' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Asistente (2)' })).toHaveAttribute('aria-selected', 'true')

    const table = screen.getByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Módulo', 'Ver', 'Crear', 'Editar', 'Eliminar'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((row) => within(row).getAllByRole('cell')[0]?.textContent)).toEqual([
      'InicioResumen del día',
      'AgendaCitas y su estado',
      'PacientesDatos de contacto',
      'ExpedientesHistoria clínica, sesiones, fotos, consentimientos',
      'InventarioExistencias y movimientos',
      'Ventas y cajaCobros y corte',
      'ReportesIngresos y desempeño',
    ])

    expect(screen.getByRole('checkbox', { name: 'Inicio: ver' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Inicio: ver' })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Pacientes: ver' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Pacientes: crear' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Ventas y caja: crear' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Agenda: eliminar' })).toBeEnabled()
    expect(within(rows[6] as HTMLElement).getAllByText('No aplica')).toHaveLength(3)
    expect(within(rows[0] as HTMLElement).getAllByText('No aplica')).toHaveLength(3)
  })

  it('grants a permission when its box is checked and confirms it', async () => {
    const fetchMock = mockRolesApi((url, init) =>
      url === '/api/roles/2/permissions/clients.create' && init?.method === 'PUT'
        ? {
            status: 200,
            body: roleDocument({ ...assistant, permissions: [...assistant.permissions, 'clients.create'] }),
          }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/roles')

    await user.click(await screen.findByRole('checkbox', { name: 'Pacientes: crear' }))

    expect(await screen.findByText('Permiso actualizado')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Pacientes: crear' })).toBeChecked()
    expect(
      fetchMock.mock.calls.filter(
        ([input, init]) => String(input) === '/api/roles/2/permissions/clients.create' && init?.method === 'PUT',
      ),
    ).toHaveLength(1)
  })

  it('revokes view and with it the rest of the module, as the server answers', async () => {
    const fetchMock = mockRolesApi((url, init) =>
      url === '/api/roles/2/permissions/sales.view' && init?.method === 'DELETE'
        ? { status: 200, body: roleDocument({ ...assistant, permissions: ['clients.view'] }) }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/roles')

    await user.click(await screen.findByRole('checkbox', { name: 'Ventas y caja: ver' }))

    expect(await screen.findByText('Permiso actualizado')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Ventas y caja: ver' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Ventas y caja: crear' })).not.toBeChecked()
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE')).toHaveLength(1)
  })

  it('explains that Administración always has full access and locks its boxes', async () => {
    const user = userEvent.setup()
    mockRolesApi()
    renderApp('/roles')

    await user.click(await screen.findByRole('tab', { name: 'Administración (1)' }))

    expect(await screen.findByText('Administración siempre tiene acceso completo')).toBeInTheDocument()
    expect(screen.getByText('Así nadie puede quedarse sin forma de entrar a esta pantalla.')).toBeInTheDocument()
    const boxes = screen.getAllByRole('checkbox')
    expect(boxes).toHaveLength(22)
    for (const box of boxes) {
      expect(box).toBeChecked()
      expect(box).toBeDisabled()
    }
  })

  it('says so when a permission cannot be saved', async () => {
    mockRolesApi((_url, init) => (init?.method === 'PUT' ? { status: 500 } : undefined))
    const user = userEvent.setup()
    renderApp('/roles')

    await user.click(await screen.findByRole('checkbox', { name: 'Pacientes: crear' }))

    expect(await screen.findByText('No pudimos guardar el cambio. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Pacientes: crear' })).not.toBeChecked()
  })

  it('tells an assistant that the screen is not available to them', async () => {
    const forbidden = {
      status: 403,
      body: { errors: [{ status: '403', title: 'Forbidden', detail: 'User does not have the right roles.' }] },
    }
    mockApi((url) => {
      if (url.startsWith('/api/me'))
        return { status: 200, body: meDocument({ id: 2, name: 'Claudia Mena', email: 'claudia@belleclinique.test' }) }
      if (url === '/api/roles' || url === '/api/permissions') return forbidden
      return undefined
    })
    renderApp('/roles')

    expect(await screen.findByText('No tienes acceso a esta pantalla.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('checks the box at once, before the server answers', async () => {
    const answered = mockRolesApi()
    let release: () => void = () => undefined
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === 'PUT') {
          await new Promise<void>((resolve) => {
            release = resolve
          })
          return new Response(
            JSON.stringify(roleDocument({ ...assistant, permissions: [...assistant.permissions, 'clients.create'] })),
            { status: 200 },
          )
        }
        return answered(input, init)
      }),
    )
    const user = userEvent.setup()
    renderApp('/roles')

    await user.click(await screen.findByRole('checkbox', { name: 'Pacientes: crear' }))

    expect(screen.getByRole('checkbox', { name: 'Pacientes: crear' })).toBeChecked()
    expect(screen.queryByText('Permiso actualizado')).not.toBeInTheDocument()

    release()
    expect(await screen.findByText('Permiso actualizado')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Pacientes: crear' })).toBeChecked()
  })

  it('keeps every box the user clicked and sends the changes one after another', async () => {
    const answered = mockRolesApi()
    const pending = new Map<string, () => void>()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (init?.method === 'PUT') {
          await new Promise<void>((resolve) => pending.set(url, resolve))
          const granted = ['clients.create', 'clients.update'].filter(
            (permission) => url.endsWith(permission) || (permission === 'clients.create' && url.endsWith('update')),
          )
          return new Response(
            JSON.stringify(roleDocument({ ...assistant, permissions: [...assistant.permissions, ...granted] })),
            { status: 200 },
          )
        }
        return answered(input, init)
      }),
    )
    const user = userEvent.setup()
    renderApp('/roles')

    await user.click(await screen.findByRole('checkbox', { name: 'Pacientes: crear' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pacientes: editar' }))
    expect(screen.getByRole('checkbox', { name: 'Pacientes: editar' })).toBeChecked()
    await waitFor(() => expect(pending.size).toBe(1))

    pending.get('/api/roles/2/permissions/clients.create')?.()
    await screen.findByText('Permiso actualizado')
    expect(screen.getByRole('checkbox', { name: 'Pacientes: editar' })).toBeChecked()

    await waitFor(() => expect(pending.size).toBe(2))
    pending.get('/api/roles/2/permissions/clients.update')?.()
    await waitFor(() => expect(screen.getAllByText('Permiso actualizado').length).toBeGreaterThan(0))
    expect(screen.getByRole('checkbox', { name: 'Pacientes: crear' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Pacientes: editar' })).toBeChecked()
  })

  it('explains that a specialist only sees what is hers', async () => {
    const specialist: RoleFixture = { id: 3, name: 'Especialista', permissions: ['clients.view'], users_count: 1 }
    const user = userEvent.setup()
    mockRolesApi((url) =>
      url === '/api/roles' ? { status: 200, body: rolesDocument([administrator, assistant, specialist]) } : undefined,
    )
    renderApp('/roles')

    await user.click(await screen.findByRole('tab', { name: 'Especialista (1)' }))

    expect(await screen.findByText('Una especialista solo ve lo suyo')).toBeInTheDocument()
    expect(
      screen.getByText(
        'En Agenda ve sus propias citas; en Pacientes y Expedientes, solo a quien tiene a su cargo. Si atiende a alguien más, ve su expediente el día de la cita, hasta que termina. Estos permisos deciden qué puede hacer ahí.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('Administración siempre tiene acceso completo')).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Asistente (2)' }))
    expect(screen.queryByText('Una especialista solo ve lo suyo')).not.toBeInTheDocument()
  })
})
