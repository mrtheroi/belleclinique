import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { meDocument, type UserListFixture, userDocument, usersDocument, validationErrorDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const users: UserListFixture[] = [
  {
    id: 1,
    name: 'Adriana Belmonte',
    email: 'adriana@belleclinique.test',
    role: 'Administración',
    status: 'active',
    last_login_at: null,
  },
  {
    id: 2,
    name: 'Claudia Mena',
    email: 'claudia@belleclinique.test',
    role: 'Asistente',
    status: 'active',
    last_login_at: '2026-10-30T15:00:00Z',
  },
  {
    id: 3,
    name: 'Paola Ríos',
    email: 'paola@belleclinique.test',
    role: 'Asistente',
    status: 'invited',
    last_login_at: null,
  },
  {
    id: 4,
    name: 'Jorge Pineda',
    email: 'jorge@belleclinique.test',
    role: 'Asistente',
    status: 'inactive',
    last_login_at: null,
  },
]

type Handler = Parameters<typeof mockApi>[0]

/** The path of a request, without its query string. */
function pathOf(url: string): string {
  return url.split('?')[0] ?? url
}

function mockUsersApi(extra: Handler = () => undefined, listed: UserListFixture[] = users) {
  return mockApi((url, init) => {
    const handled = extra(pathOf(url), init)
    if (handled !== undefined) return handled
    if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
    if (pathOf(url) === '/api/users' && (init?.method ?? 'GET') === 'GET')
      return { status: 200, body: usersDocument(listed) }
    return undefined
  })
}

function requestsTo(fetchMock: ReturnType<typeof mockApi>, path: string, method: string) {
  return fetchMock.mock.calls
    .filter(([input, init]) => pathOf(String(input)) === path && init?.method === method)
    .map(([, init]) => (init?.body === undefined ? undefined : JSON.parse(String(init.body))))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('users screen', () => {
  it('lists the users with their role, last access, status and access', async () => {
    mockUsersApi()

    renderApp('/usuarios')

    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument()
    expect(await screen.findByText('3 activos de 4, 0 especialistas')).toBeInTheDocument()
    const table = screen.getByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Usuario', 'Rol', 'Especialista', 'Estado', 'Acceso'])

    const rows = within(table).getAllByRole('row').slice(1)
    const own = rows[0] as HTMLElement
    expect(within(own).getByText('adriana@belleclinique.test')).toBeInTheDocument()
    expect(within(own).getByText('Administración')).toBeInTheDocument()
    expect(within(own).getByText('Aún no entra')).toBeInTheDocument()
    expect(within(own).getByText('Activo')).toBeInTheDocument()
    expect(within(own).getByText('Tu cuenta')).toBeInTheDocument()
    expect(within(own).queryByRole('switch')).not.toBeInTheDocument()
    expect(within(own).queryByRole('combobox')).not.toBeInTheDocument()

    const claudia = rows[1] as HTMLElement
    expect(within(claudia).getByRole('combobox', { name: 'Rol de Claudia Mena' })).toHaveTextContent('Asistente')
    expect(within(claudia).getByText('30 oct 2026')).toBeInTheDocument()
    expect(within(claudia).getByRole('switch', { name: 'Acceso de Claudia Mena' })).toBeChecked()

    expect(within(rows[2] as HTMLElement).getByText('Invitación pendiente')).toBeInTheDocument()
    const jorge = rows[3] as HTMLElement
    expect(within(jorge).getByText('Inactivo')).toBeInTheDocument()
    expect(within(jorge).getByRole('switch', { name: 'Acceso de Jorge Pineda' })).not.toBeChecked()
  })

  it('changes the role of another user and confirms it', async () => {
    const fetchMock = mockUsersApi((url, init) =>
      url === '/api/users/2' && init?.method === 'PATCH'
        ? { status: 200, body: userDocument({ ...users[1]!, role: 'Administración' }) }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('combobox', { name: 'Rol de Claudia Mena' }))
    await user.click(await screen.findByRole('option', { name: 'Administración' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Claudia Mena ahora es Administración')
    expect(requestsTo(fetchMock, '/api/users/2', 'PATCH')).toEqual([
      { data: { type: 'users', id: '2', attributes: { role: 'Administración' } } },
    ])
  })

  it('shows and gives the role «Especialista»', async () => {
    const specialist: UserListFixture = { ...users[3]!, role: 'Especialista' }
    const fetchMock = mockUsersApi(
      (url, init) =>
        url === '/api/users/2' && init?.method === 'PATCH'
          ? { status: 200, body: userDocument({ ...users[1]!, role: 'Especialista' }) }
          : undefined,
      [users[0]!, users[1]!, users[2]!, specialist],
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    const row = (await screen.findByText(specialist.email)).closest('tr')!
    expect(within(row).getByRole('combobox', { name: `Rol de ${specialist.name}` })).toHaveTextContent('Especialista')
    await user.click(screen.getByRole('combobox', { name: 'Rol de Claudia Mena' }))
    await user.click(await screen.findByRole('option', { name: 'Especialista' }))

    const dialog = await screen.findByRole('dialog', { name: 'Marcar como especialista' })
    expect(requestsTo(fetchMock, '/api/users/2', 'PATCH')).toEqual([])
    expect(
      within(dialog).getByText(
        'Claudia Mena tendrá su columna en la Agenda y podrá tener pacientes a su cargo. Su rol será Especialista.',
      ),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('checkbox', { name: 'Faciales' }))
    await user.type(within(dialog).getByLabelText('Cabina o consultorio'), 'Cabina 2')
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como especialista' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Claudia Mena ya es especialista')
    expect(requestsTo(fetchMock, '/api/users/2', 'PATCH')).toEqual([
      {
        data: {
          type: 'users',
          id: '2',
          attributes: { role: 'Especialista', specialist: { areas: ['facial'], room: 'Cabina 2' } },
        },
      },
    ])
  })

  it('suspends and restores access with the switch', async () => {
    const fetchMock = mockUsersApi((url, init) => {
      if (init?.method !== 'PATCH') return undefined
      if (url === '/api/users/2') return { status: 200, body: userDocument({ ...users[1]!, status: 'inactive' }) }
      if (url === '/api/users/4') return { status: 200, body: userDocument({ ...users[3]!, status: 'active' }) }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/usuarios')

    const claudia = await screen.findByRole('switch', { name: 'Acceso de Claudia Mena' })
    await user.click(claudia)

    expect(await screen.findByRole('status')).toHaveTextContent('Claudia Mena: acceso suspendido')
    expect(claudia).not.toBeChecked()

    await user.click(screen.getByRole('switch', { name: 'Acceso de Jorge Pineda' }))

    expect(await screen.findByText('Jorge Pineda: acceso activado')).toBeInTheDocument()
    expect(requestsTo(fetchMock, '/api/users/2', 'PATCH')).toEqual([
      { data: { type: 'users', id: '2', attributes: { is_active: false } } },
    ])
    expect(requestsTo(fetchMock, '/api/users/4', 'PATCH')).toEqual([
      { data: { type: 'users', id: '4', attributes: { is_active: true } } },
    ])
  })

  it('shows a suspended pending invitation without access, and gives it back', async () => {
    const invitee = users.find((listed) => listed.status === 'invited')!
    const fetchMock = mockUsersApi(
      (url, init) => {
        if (init?.method === 'PATCH' && url === `/api/users/${invitee.id}`)
          return { status: 200, body: userDocument({ ...invitee, is_active: true }) }
        return undefined
      },
      [...users.filter((listed) => listed !== invitee), { ...invitee, is_active: false }],
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    const access = await screen.findByRole('switch', { name: `Acceso de ${invitee.name}` })
    expect(access).not.toBeChecked()
    await user.click(access)

    expect(await screen.findByText(`${invitee.name}: acceso activado`)).toBeInTheDocument()
    expect(access).toBeChecked()
    expect(requestsTo(fetchMock, `/api/users/${invitee.id}`, 'PATCH')).toEqual([
      { data: { type: 'users', id: String(invitee.id), attributes: { is_active: true } } },
    ])
  })

  it('asks the list again after inviting, so a full page sends the new user to the next one', async () => {
    const full: UserListFixture[] = Array.from({ length: 25 }, (_, index) => ({
      id: index + 1,
      name: `Persona ${index + 1}`,
      email: `persona${index + 1}@belleclinique.test`,
      role: 'Asistente',
      status: 'active',
      last_login_at: null,
    }))
    const invited: UserListFixture = {
      ...full[0]!,
      id: 26,
      name: 'Sofía Herrera',
      email: 'sofia@belleclinique.test',
      status: 'invited',
    }
    let sent = false
    mockApi((url, init) => {
      if (url.startsWith('/api/me')) return { status: 200, body: meDocument(me) }
      if (pathOf(url) === '/api/users' && init?.method === 'POST') {
        sent = true
        return { status: 201, body: userDocument(invited) }
      }
      if (pathOf(url) === '/api/users')
        return {
          status: 200,
          body: usersDocument(full, sent ? { total: 26, last_page: 2, active: 26 } : { active: 25 }),
        }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/usuarios')
    await user.click(await screen.findByRole('button', { name: 'Invitar usuario' }))
    const dialog = await screen.findByRole('dialog', { name: 'Invitar usuario' })
    await user.type(within(dialog).getByLabelText('Nombre'), 'Sofía Herrera')
    await user.type(within(dialog).getByLabelText('Correo'), 'sofia@belleclinique.test')
    await user.click(within(dialog).getByRole('button', { name: 'Enviar invitación' }))

    expect(await screen.findByText('Invitación creada para Sofía Herrera')).toBeInTheDocument()
    expect(await screen.findByRole('navigation', { name: 'Páginas de usuarios' })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(26)
    expect(screen.queryByText('sofia@belleclinique.test')).not.toBeInTheDocument()
  })

  it('invites a new user from the dialog', async () => {
    const invited: UserListFixture = {
      id: 5,
      name: 'Sofía Herrera',
      email: 'sofia@belleclinique.test',
      role: 'Administración',
      status: 'invited',
      last_login_at: null,
    }
    let sent = false
    const fetchMock = mockUsersApi((url, init) => {
      if (url === '/api/users' && init?.method === 'POST') {
        sent = true
        return { status: 201, body: userDocument(invited) }
      }
      if (url === '/api/users' && sent) return { status: 200, body: usersDocument([...users, invited], { active: 4 }) }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Invitar usuario' }))
    const dialog = await screen.findByRole('dialog', { name: 'Invitar usuario' })
    expect(within(dialog).getByText('Recibirá un correo para crear su contraseña.')).toBeInTheDocument()
    expect(within(dialog).getByRole('combobox', { name: 'Rol' })).toHaveTextContent('Asistente')

    await user.type(within(dialog).getByLabelText('Nombre'), 'Sofía Herrera')
    await user.type(within(dialog).getByLabelText('Correo'), 'sofia@belleclinique.test')
    await user.click(within(dialog).getByRole('combobox', { name: 'Rol' }))
    await user.click(await screen.findByRole('option', { name: 'Administración' }))
    await user.click(within(dialog).getByRole('button', { name: 'Enviar invitación' }))

    expect(await screen.findByText('Invitación creada para Sofía Herrera')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Invitar usuario' })).not.toBeInTheDocument()
    expect(await screen.findByText('sofia@belleclinique.test')).toBeInTheDocument()
    expect(screen.getByText('4 activos de 5, 0 especialistas')).toBeInTheDocument()
    expect(requestsTo(fetchMock, '/api/users', 'POST')).toEqual([
      {
        data: {
          type: 'users',
          attributes: { name: 'Sofía Herrera', email: 'sofia@belleclinique.test', role: 'Administración' },
        },
      },
    ])
  })

  it('shows what to fix when the invitation is rejected', async () => {
    mockUsersApi((url, init) =>
      url === '/api/users' && init?.method === 'POST'
        ? {
            status: 422,
            body: validationErrorDocument({ name: 'Escribe su nombre.', email: 'Ese correo ya tiene una cuenta.' }),
          }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Invitar usuario' }))
    const dialog = await screen.findByRole('dialog', { name: 'Invitar usuario' })
    await user.type(within(dialog).getByLabelText('Correo'), 'claudia@belleclinique.test')
    await user.click(within(dialog).getByRole('button', { name: 'Enviar invitación' }))

    expect(await within(dialog).findByText('Escribe su nombre.')).toBeInTheDocument()
    expect(within(dialog).getByText('Ese correo ya tiene una cuenta.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true')
    expect(within(dialog).getByLabelText('Correo')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('dialog', { name: 'Invitar usuario' })).toBeInTheDocument()
  })

  it('resends a pending invitation from its row', async () => {
    const fetchMock = mockUsersApi((url, init) =>
      url === '/api/users/3/invitation' && init?.method === 'POST' ? { status: 204 } : undefined,
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    const rows = (await screen.findAllByRole('row')).slice(1)
    expect(
      within(rows[1] as HTMLElement).queryByRole('button', { name: /Reenviar invitación/ }),
    ).not.toBeInTheDocument()
    await user.click(within(rows[2] as HTMLElement).getByRole('button', { name: 'Reenviar invitación a Paola Ríos' }))

    expect(await screen.findByText('Invitación reenviada a Paola Ríos')).toBeInTheDocument()
    expect(requestsTo(fetchMock, '/api/users/3/invitation', 'POST')).toHaveLength(1)
  })

  it('tells an assistant that the screen is not available to them', async () => {
    mockApi((url) => {
      if (url.startsWith('/api/me'))
        return { status: 200, body: meDocument({ id: 2, name: 'Claudia Mena', email: 'claudia@belleclinique.test' }) }
      if (pathOf(url) === '/api/users')
        return {
          status: 403,
          body: { errors: [{ status: '403', title: 'Forbidden', detail: 'User does not have the right roles.' }] },
        }
      return undefined
    })

    renderApp('/usuarios')

    expect(await screen.findByText('No tienes acceso a esta pantalla.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Invitar usuario' })).not.toBeInTheDocument()
  })

  it('says so when a change cannot be saved', async () => {
    mockUsersApi((_url, init) => (init?.method === 'PATCH' ? { status: 500 } : undefined))
    const user = userEvent.setup()
    renderApp('/usuarios')

    const claudia = await screen.findByRole('switch', { name: 'Acceso de Claudia Mena' })
    await user.click(claudia)

    expect(await screen.findByText('No pudimos guardar el cambio. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(claudia).toBeChecked()
  })

  it('says so inside the dialog when the invitation cannot be sent', async () => {
    mockUsersApi((url, init) => (url === '/api/users' && init?.method === 'POST' ? { status: 500 } : undefined))
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Invitar usuario' }))
    const dialog = await screen.findByRole('dialog', { name: 'Invitar usuario' })
    await user.type(within(dialog).getByLabelText('Nombre'), 'Sofía Herrera')
    await user.type(within(dialog).getByLabelText('Correo'), 'sofia@belleclinique.test')
    await user.click(within(dialog).getByRole('button', { name: 'Enviar invitación' }))

    expect(await within(dialog).findByText('No pudimos enviar la invitación. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nombre')).toHaveValue('Sofía Herrera')
    expect(screen.queryByText('sofia@belleclinique.test')).not.toBeInTheDocument()
  })

  it('moves between pages when there are more users than fit in one', async () => {
    const secondPage: UserListFixture[] = [
      {
        id: 26,
        name: 'Itzel Vargas',
        email: 'itzel@belleclinique.test',
        role: 'Asistente',
        status: 'active',
        last_login_at: null,
      },
    ]
    const fetchMock = mockApi((url) => {
      if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
      if (pathOf(url) !== '/api/users') return undefined
      const pageNumber = new URL(url, 'http://localhost').searchParams.get('page[number]')
      return pageNumber === '2'
        ? { status: 200, body: usersDocument(secondPage, { current_page: 2, total: 26, last_page: 2, active: 25 }) }
        : { status: 200, body: usersDocument(users, { current_page: 1, total: 26, last_page: 2, active: 25 }) }
    })
    const user = userEvent.setup()
    renderApp('/usuarios')

    expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument()
    expect(screen.getByText('25 activos de 26, 0 especialistas')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    expect(await screen.findByText('itzel@belleclinique.test')).toBeInTheDocument()
    expect(screen.getByText('Página 2 de 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled()
    const requested = fetchMock.mock.calls
      .map(([input]) => String(input))
      .filter((url) => pathOf(url) === '/api/users')
      .map((url) => Object.fromEntries(new URL(url, 'http://localhost').searchParams))
    expect(requested).toEqual([
      { include: 'roles', 'page[number]': '1', 'page[size]': '25' },
      { include: 'roles', 'page[number]': '2', 'page[size]': '25' },
    ])
  })

  it('shows no pager when every user fits in one page', async () => {
    mockUsersApi()
    renderApp('/usuarios')

    expect(await screen.findByText('3 activos de 4, 0 especialistas')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Siguiente' })).not.toBeInTheDocument()
  })
})

describe('specialists on the users screen', () => {
  it('shows who is a specialist, with her areas and room, and offers it to the rest', async () => {
    const listed: UserListFixture[] = [
      users[0]!,
      { ...users[1]!, specialist: { areas: ['facial', 'injectable'], room: 'Cabina 2' } },
      users[2]!,
      users[3]!,
    ]
    mockUsersApi(undefined, listed)
    renderApp('/usuarios')

    const claudia = await screen.findByRole('row', { name: /Claudia Mena/ })
    expect(within(claudia).getByText('Faciales')).toBeInTheDocument()
    expect(within(claudia).getByText('Inyectables')).toBeInTheDocument()
    expect(within(claudia).getByText('Cabina 2')).toBeInTheDocument()
    expect(within(claudia).getByRole('button', { name: 'Editar especialista: Claudia Mena' })).toBeInTheDocument()

    const paola = screen.getByRole('row', { name: /Paola Ríos/ })
    expect(within(paola).getByRole('button', { name: 'Marcar como especialista a Paola Ríos' })).toBeInTheDocument()
    const jorge = screen.getByRole('row', { name: /Jorge Pineda/ })
    expect(within(jorge).getByText('No')).toBeInTheDocument()
    expect(within(jorge).queryByRole('button', { name: /especialista/ })).not.toBeInTheDocument()

    expect(screen.getByText('3 activos de 4, 1 especialista')).toBeInTheDocument()
  })

  it('makes someone a specialist with the areas she attends and her room', async () => {
    const fetchMock = mockUsersApi((url, init) =>
      url === '/api/users/2' && init?.method === 'PATCH'
        ? {
            status: 200,
            body: userDocument({ ...users[1]!, specialist: { areas: ['facial', 'injectable'], room: 'Cabina 2' } }),
          }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Marcar como especialista a Claudia Mena' }))
    const dialog = await screen.findByRole('dialog', { name: 'Marcar como especialista' })
    expect(
      within(dialog).getByText(
        'Claudia Mena tendrá su columna en la Agenda y podrá tener pacientes a su cargo. Su rol sigue siendo Asistente.',
      ),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('checkbox', { name: 'Faciales' }))
    await user.click(within(dialog).getByRole('checkbox', { name: 'Inyectables' }))
    await user.type(within(dialog).getByLabelText('Cabina o consultorio'), ' Cabina 2 ')
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como especialista' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Claudia Mena ya es especialista')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('3 activos de 4, 1 especialista')).toBeInTheDocument()
    expect(requestsTo(fetchMock, '/api/users/2', 'PATCH')).toEqual([
      {
        data: {
          type: 'users',
          id: '2',
          attributes: { specialist: { areas: ['facial', 'injectable'], room: 'Cabina 2' } },
        },
      },
    ])
    const claudia = screen.getByRole('row', { name: /Claudia Mena/ })
    expect(within(claudia).getByRole('button', { name: 'Editar especialista: Claudia Mena' })).toBeInTheDocument()
  })

  it('edits the areas and room of a specialist', async () => {
    const claudia: UserListFixture = { ...users[1]!, specialist: { areas: ['facial'], room: 'Cabina 2' } }
    const fetchMock = mockUsersApi(
      (url, init) =>
        url === '/api/users/2' && init?.method === 'PATCH'
          ? {
              status: 200,
              body: userDocument({ ...claudia, specialist: { areas: ['facial', 'body'], room: 'Cabina 3' } }),
            }
          : undefined,
      [users[0]!, claudia],
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Editar especialista: Claudia Mena' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar especialista' })
    expect(within(dialog).getByRole('checkbox', { name: 'Faciales' })).toBeChecked()
    expect(within(dialog).getByLabelText('Cabina o consultorio')).toHaveValue('Cabina 2')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Corporales' }))
    await user.clear(within(dialog).getByLabelText('Cabina o consultorio'))
    await user.type(within(dialog).getByLabelText('Cabina o consultorio'), 'Cabina 3')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Datos de Claudia Mena actualizados')
    expect(requestsTo(fetchMock, '/api/users/2', 'PATCH')).toEqual([
      { data: { type: 'users', id: '2', attributes: { specialist: { areas: ['facial', 'body'], room: 'Cabina 3' } } } },
    ])
  })

  it('keeps the dialog open with what to fix when the profile is incomplete', async () => {
    mockUsersApi((url, init) =>
      url === '/api/users/2' && init?.method === 'PATCH'
        ? {
            status: 422,
            body: validationErrorDocument({
              'specialist/areas': 'Elige al menos un área.',
              'specialist/room': 'Escribe su cabina o consultorio.',
            }),
          }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Marcar como especialista a Claudia Mena' }))
    const dialog = await screen.findByRole('dialog', { name: 'Marcar como especialista' })
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como especialista' }))

    expect(await within(dialog).findByText('Elige al menos un área.')).toBeInTheDocument()
    expect(within(dialog).getByText('Escribe su cabina o consultorio.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Cabina o consultorio')).toHaveAttribute('aria-invalid', 'true')
  })

  it('says who else uses the room she types, even if she is on another page', async () => {
    mockUsersApi((url) =>
      url === '/api/specialists'
        ? {
            status: 200,
            body: {
              data: [
                {
                  type: 'specialists',
                  id: '9',
                  attributes: { name: 'Paola Ríos', areas: ['facial'], room: 'Cabina 2', patients: 0 },
                },
              ],
              links: { self: 'http://localhost:8000/api/specialists' },
            },
          }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Marcar como especialista a Claudia Mena' }))
    const dialog = await screen.findByRole('dialog', { name: 'Marcar como especialista' })
    await user.type(within(dialog).getByLabelText('Cabina o consultorio'), 'cabina 2 ')

    expect(within(dialog).getByText('También la usa Paola Ríos.')).toBeInTheDocument()
  })

  it('counts the specialists of every page, not only the one shown', async () => {
    mockApi((url) => {
      if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
      if (pathOf(url) === '/api/users')
        return { status: 200, body: usersDocument(users, { total: 30, active: 28, specialists: 3 }) }
      return undefined
    })
    renderApp('/usuarios')

    expect(await screen.findByText('28 activos de 30, 3 especialistas')).toBeInTheDocument()
  })

  it('tells when the profile could not be saved for another reason', async () => {
    mockUsersApi((url, init) =>
      url === '/api/users/2' && init?.method === 'PATCH' ? { status: 500, body: { errors: [] } } : undefined,
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Marcar como especialista a Claudia Mena' }))
    const dialog = await screen.findByRole('dialog', { name: 'Marcar como especialista' })
    await user.click(within(dialog).getByRole('checkbox', { name: 'Faciales' }))
    await user.type(within(dialog).getByLabelText('Cabina o consultorio'), 'Cabina 2')
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como especialista' }))

    expect(await within(dialog).findByText('No pudimos guardar los datos. Inténtalo de nuevo.')).toBeInTheDocument()
  })

  it('tells when the server rejects the profile for something the form does not show', async () => {
    mockUsersApi((url, init) =>
      url === '/api/users/2' && init?.method === 'PATCH'
        ? { status: 422, body: validationErrorDocument({ specialist: 'El perfil no es válido.' }) }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Marcar como especialista a Claudia Mena' }))
    const dialog = await screen.findByRole('dialog', { name: 'Marcar como especialista' })
    await user.click(within(dialog).getByRole('checkbox', { name: 'Faciales' }))
    await user.type(within(dialog).getByLabelText('Cabina o consultorio'), 'Cabina 2')
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como especialista' }))

    expect(await within(dialog).findByText('No pudimos guardar los datos. Inténtalo de nuevo.')).toBeInTheDocument()
  })

  it('stops someone being a specialist, handing her patients to another one and giving her a new role', async () => {
    const paola: UserListFixture = {
      ...users[3]!,
      status: 'active',
      role: 'Especialista',
      specialist: { areas: ['facial'], room: 'Cabina 1', patients: 2 },
    }
    let removed = false
    const fetchMock = mockUsersApi((url, init) => {
      if (url === '/api/specialists') {
        return {
          status: 200,
          body: {
            data: [
              {
                type: 'specialists',
                id: '4',
                attributes: { name: paola.name, areas: ['facial'], room: 'Cabina 1', patients: 0 },
              },
              {
                type: 'specialists',
                id: '9',
                attributes: { name: 'Lucía Vera', areas: ['body'], room: 'Cabina 3', patients: 0 },
              },
            ],
            links: { self: 'http://localhost:8000/api/specialists' },
          },
        }
      }
      if (url === '/api/users/4' && init?.method === 'PATCH') {
        removed = true
        return { status: 200, body: userDocument({ ...paola, role: 'Asistente', specialist: null }) }
      }
      if (url === '/api/users' && (init?.method ?? 'GET') === 'GET') {
        const listed = [
          users[0]!,
          users[1]!,
          removed ? { ...paola, role: 'Asistente' as const, specialist: null } : paola,
        ]
        return { status: 200, body: usersDocument(listed) }
      }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: `Editar especialista: ${paola.name}` }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar especialista' })
    expect(within(dialog).getByText('2 pacientes a su cargo')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Quitar como especialista' }))

    const removal = await screen.findByRole('dialog', { name: `Quitar a ${paola.name} como especialista` })
    expect(
      within(removal).getByText('Su cuenta se conserva. Deja de tener columna en la Agenda y de recibir citas.'),
    ).toBeInTheDocument()
    await user.click(within(removal).getByRole('combobox', { name: 'Pasar sus 2 pacientes a' }))
    expect(await screen.findByRole('option', { name: 'Dejarlos sin especialista a cargo' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: paola.name })).not.toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: 'Lucía Vera' }))
    await user.click(within(removal).getByRole('combobox', { name: 'Nuevo rol de su cuenta' }))
    await user.click(await screen.findByRole('option', { name: 'Asistente' }))
    await user.click(within(removal).getByRole('button', { name: 'Quitar como especialista' }))

    expect(await screen.findByRole('status')).toHaveTextContent(`${paola.name} ya no es especialista`)
    expect(requestsTo(fetchMock, '/api/users/4', 'PATCH')).toEqual([
      { data: { type: 'users', id: '4', attributes: { specialist: null, hand_over_to: '9', role: 'Asistente' } } },
    ])
    const row = screen.getByRole('row', { name: new RegExp(paola.name) })
    expect(within(row).getByRole('button', { name: `Marcar como especialista a ${paola.name}` })).toBeInTheDocument()
  })

  it('shows the patients handed over in the count of the specialist who now has them', async () => {
    const paola: UserListFixture = {
      ...users[3]!,
      status: 'active',
      role: 'Especialista',
      specialist: { areas: ['facial'], room: 'Cabina 1', patients: 2 },
    }
    const lucia: UserListFixture = {
      ...users[2]!,
      id: 9,
      name: 'Lucía Vera',
      email: 'lucia@belleclinique.test',
      status: 'active',
      role: 'Especialista',
      specialist: { areas: ['body'], room: 'Cabina 3', patients: 0 },
    }
    let handedOver = false
    mockUsersApi((url, init) => {
      if (url === '/api/specialists') {
        return {
          status: 200,
          body: {
            data: [
              {
                type: 'specialists',
                id: '4',
                attributes: { name: paola.name, areas: ['facial'], room: 'Cabina 1', patients: 0 },
              },
              {
                type: 'specialists',
                id: '9',
                attributes: { name: lucia.name, areas: ['body'], room: 'Cabina 3', patients: 0 },
              },
            ],
            links: { self: 'http://localhost:8000/api/specialists' },
          },
        }
      }
      if (url === '/api/users/4' && init?.method === 'PATCH') {
        handedOver = true
        return { status: 200, body: userDocument({ ...paola, specialist: null }) }
      }
      if (url === '/api/users' && (init?.method ?? 'GET') === 'GET') {
        const listed = handedOver
          ? [users[0]!, { ...paola, specialist: null }, { ...lucia, specialist: { ...lucia.specialist!, patients: 2 } }]
          : [users[0]!, paola, lucia]
        return { status: 200, body: usersDocument(listed) }
      }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: `Editar especialista: ${paola.name}` }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar especialista' })
    await user.click(within(dialog).getByRole('button', { name: 'Quitar como especialista' }))
    const removal = await screen.findByRole('dialog', { name: `Quitar a ${paola.name} como especialista` })
    await user.click(within(removal).getByRole('combobox', { name: 'Pasar sus 2 pacientes a' }))
    await user.click(await screen.findByRole('option', { name: lucia.name }))
    await user.click(within(removal).getByRole('combobox', { name: 'Nuevo rol de su cuenta' }))
    await user.click(await screen.findByRole('option', { name: 'Asistente' }))
    await user.click(within(removal).getByRole('button', { name: 'Quitar como especialista' }))
    expect(await screen.findByRole('status')).toHaveTextContent(`${paola.name} ya no es especialista`)

    await user.click(screen.getByRole('button', { name: `Editar especialista: ${lucia.name}` }))
    const hers = await screen.findByRole('dialog', { name: 'Editar especialista' })
    expect(await within(hers).findByText('2 pacientes a su cargo')).toBeInTheDocument()
  })

  it('says what is missing to stop someone being a specialist', async () => {
    const paola: UserListFixture = {
      ...users[3]!,
      status: 'active',
      role: 'Especialista',
      specialist: { areas: ['facial'], room: 'Cabina 1', patients: 2 },
    }
    mockUsersApi(
      (url, init) =>
        url === '/api/users/4' && init?.method === 'PATCH'
          ? {
              status: 422,
              body: validationErrorDocument({
                hand_over_to: 'Elige quién se queda con sus pacientes.',
                role: 'Elige su nuevo rol.',
              }),
            }
          : undefined,
      [users[0]!, paola],
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: `Editar especialista: ${paola.name}` }))
    await user.click(await screen.findByRole('button', { name: 'Quitar como especialista' }))
    const removal = await screen.findByRole('dialog', { name: `Quitar a ${paola.name} como especialista` })
    await user.click(within(removal).getByRole('button', { name: 'Quitar como especialista' }))

    expect(await within(removal).findByText('Elige quién se queda con sus pacientes.')).toBeInTheDocument()
    expect(within(removal).getByText('Elige su nuevo rol.')).toBeInTheDocument()
  })

  it('stops someone with no patients and another role being a specialist with nothing else to ask', async () => {
    const claudia: UserListFixture = { ...users[1]!, specialist: { areas: ['facial'], room: 'Cabina 2' } }
    const fetchMock = mockUsersApi(
      (url, init) =>
        url === '/api/users/2' && init?.method === 'PATCH'
          ? { status: 200, body: userDocument({ ...claudia, specialist: null }) }
          : undefined,
      [users[0]!, claudia],
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Editar especialista: Claudia Mena' }))
    await user.click(await screen.findByRole('button', { name: 'Quitar como especialista' }))
    const removal = await screen.findByRole('dialog', { name: 'Quitar a Claudia Mena como especialista' })
    expect(within(removal).queryByRole('combobox')).not.toBeInTheDocument()
    await user.click(within(removal).getByRole('button', { name: 'Quitar como especialista' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Claudia Mena ya no es especialista')
    expect(screen.getByText('2 activos de 2, 0 especialistas')).toBeInTheDocument()
    expect(requestsTo(fetchMock, '/api/users/2', 'PATCH')).toEqual([
      { data: { type: 'users', id: '2', attributes: { specialist: null } } },
    ])
  })

  it('invites a specialist with the areas she attends and her room', async () => {
    const fetchMock = mockUsersApi((url, init) =>
      url === '/api/users' && init?.method === 'POST'
        ? {
            status: 201,
            body: userDocument({
              id: 5,
              name: 'Lucía Vera',
              email: 'lucia@belleclinique.test',
              role: 'Especialista',
              status: 'invited',
              last_login_at: null,
              specialist: { areas: ['body'], room: 'Cabina 3' },
            }),
          }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Invitar usuario' }))
    const dialog = await screen.findByRole('dialog', { name: 'Invitar usuario' })
    expect(within(dialog).queryByLabelText('Cabina o consultorio')).not.toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('Nombre'), 'Lucía Vera')
    await user.type(within(dialog).getByLabelText('Correo'), 'lucia@belleclinique.test')
    await user.click(within(dialog).getByRole('combobox', { name: 'Rol' }))
    await user.click(await screen.findByRole('option', { name: 'Especialista' }))
    await user.click(within(dialog).getByRole('checkbox', { name: 'Corporales' }))
    await user.type(within(dialog).getByLabelText('Cabina o consultorio'), 'Cabina 3')
    await user.click(within(dialog).getByRole('button', { name: 'Enviar invitación' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Invitación creada para Lucía Vera')
    expect(requestsTo(fetchMock, '/api/users', 'POST')).toEqual([
      {
        data: {
          type: 'users',
          attributes: {
            name: 'Lucía Vera',
            email: 'lucia@belleclinique.test',
            role: 'Especialista',
            specialist: { areas: ['body'], room: 'Cabina 3' },
          },
        },
      },
    ])
  })

  it('says what is missing to invite a specialist', async () => {
    mockUsersApi((url, init) =>
      url === '/api/users' && init?.method === 'POST'
        ? {
            status: 422,
            body: validationErrorDocument({
              'specialist/areas': 'Elige al menos un área.',
              'specialist/room': 'Escribe su cabina o consultorio.',
            }),
          }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/usuarios')

    await user.click(await screen.findByRole('button', { name: 'Invitar usuario' }))
    const dialog = await screen.findByRole('dialog', { name: 'Invitar usuario' })
    await user.type(within(dialog).getByLabelText('Nombre'), 'Lucía Vera')
    await user.type(within(dialog).getByLabelText('Correo'), 'lucia@belleclinique.test')
    await user.click(within(dialog).getByRole('combobox', { name: 'Rol' }))
    await user.click(await screen.findByRole('option', { name: 'Especialista' }))
    await user.click(within(dialog).getByRole('button', { name: 'Enviar invitación' }))

    expect(await within(dialog).findByText('Elige al menos un área.')).toBeInTheDocument()
    expect(within(dialog).getByText('Escribe su cabina o consultorio.')).toBeInTheDocument()
  })
})
