import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { meDocument, usersDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const adminUser = { id: 1, name: 'Adriana Belmonte', email: 'admin@belleclinique.test' }

function mockSignedIn() {
  return mockApi((url) => (url.startsWith('/api/me') ? { status: 200, body: meDocument(adminUser) } : undefined))
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('app shell', () => {
  it('shows the module menu grouped as in the design', async () => {
    mockSignedIn()

    renderApp('/')

    const menu = await screen.findByRole('navigation', { name: 'Módulos' })
    const groups = {
      Operación: ['Inicio', 'Agenda', 'Pacientes', 'Expedientes'],
      Negocio: ['Ventas y caja', 'Inventario', 'Reportes'],
      Configuración: ['Servicios', 'Usuarios', 'Roles y permisos'],
    }
    for (const [group, modules] of Object.entries(groups)) {
      const section = within(menu).getByRole('group', { name: group })
      expect(
        within(section)
          .getAllByRole('link')
          .map((link) => link.textContent),
      ).toEqual(modules)
    }
  })

  it('offers «Expedientes» only to who can also see the patients it lists', async () => {
    mockApi((url) =>
      url.startsWith('/api/me')
        ? { status: 200, body: meDocument({ ...adminUser, role: 'Asistente', permissions: ['records.view'] }) }
        : undefined,
    )
    renderApp('/')

    const menu = await screen.findByRole('navigation', { name: 'Módulos' })
    expect(within(menu).queryByRole('link', { name: 'Expedientes' })).not.toBeInTheDocument()
  })

  it('leaves «Expedientes» out of the menu of a specialist, whose patients are all in «Pacientes»', async () => {
    const permissions = ['appointments.view', 'clients.view', 'records.view']
    mockApi((url) =>
      url.startsWith('/api/me')
        ? { status: 200, body: meDocument({ ...adminUser, role: 'Especialista', permissions }) }
        : undefined,
    )
    renderApp('/')

    const menu = await screen.findByRole('navigation', { name: 'Módulos' })
    expect(
      within(menu)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Inicio', 'Agenda', 'Pacientes'])
  })

  it('shows the signed-in user with their role at the foot of the menu, as in the design', async () => {
    mockSignedIn()

    renderApp('/')

    const account = await screen.findByRole('button', { name: /Adriana Belmonte/ })
    expect(account).toHaveTextContent('Administración')
    expect(account).not.toHaveTextContent('@')
  })

  it('marks only the current module as selected', async () => {
    mockSignedIn()

    renderApp('/inventario')

    expect(await screen.findByRole('heading', { name: 'Inventario' })).toBeInTheDocument()
    const menu = screen.getByRole('navigation', { name: 'Módulos' })
    const current = within(menu).getByRole('link', { name: 'Inventario' })
    expect(current).toHaveAttribute('aria-current', 'page')
    expect(current).toHaveAttribute('data-active', 'true')
    const others = within(menu)
      .getAllByRole('link')
      .filter((link) => link !== current)
    for (const link of others) {
      expect(link).not.toHaveAttribute('aria-current')
      expect(link).not.toHaveAttribute('data-active')
    }
  })

  it('sends a visitor without a session from a module to the login screen', async () => {
    mockApi((url) => (url.startsWith('/api/me') ? { status: 401 } : undefined))

    const { router } = renderApp('/agenda')

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('signs out from the account menu and returns to the login screen', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-token-value'
    let signedIn = true
    const fetchMock = mockApi((url, init) => {
      if (url.endsWith('/api/logout') && init?.method === 'POST') {
        signedIn = false
        return { status: 204 }
      }
      if (url.startsWith('/api/me')) {
        return signedIn ? { status: 200, body: meDocument(adminUser) } : { status: 401 }
      }
      return undefined
    })
    const user = userEvent.setup()
    const { router } = renderApp('/')

    await user.click(await screen.findByRole('button', { name: /Adriana Belmonte/ }))
    await user.click(await screen.findByRole('menuitem', { name: 'Cerrar sesión' }))

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    const logoutCall = fetchMock.mock.calls.find(([input]) => String(input) === '/api/logout')
    expect(logoutCall?.[1]?.method).toBe('POST')
    expect(new Headers(logoutCall?.[1]?.headers).get('X-XSRF-TOKEN')).toBe('csrf-token-value')
  })

  it('opens and closes the menu with the arrow on its edge', async () => {
    mockSignedIn()
    const user = userEvent.setup()
    const { container } = renderApp('/')

    const close = await screen.findByRole('button', { name: 'Cerrar menú' })
    const sidebar = container.querySelector('[data-slot="sidebar"][data-state]')
    expect(sidebar).toHaveAttribute('data-state', 'expanded')
    expect(close).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByRole('button', { name: 'Mostrar u ocultar menú' })).not.toBeInTheDocument()

    await user.click(close)

    expect(sidebar).toHaveAttribute('data-state', 'collapsed')
    const open = screen.getByRole('button', { name: 'Abrir menú' })
    expect(open).toHaveAttribute('aria-expanded', 'false')

    await user.click(open)

    expect(sidebar).toHaveAttribute('data-state', 'expanded')
  })

  it('shows the emblem with the clinic name as text at the top of the menu', async () => {
    mockSignedIn()
    const { container } = renderApp('/')

    expect(await screen.findByRole('img', { name: 'Belle Clinique' })).toBeInTheDocument()
    const header = container.querySelector('[data-slot="sidebar-header"]')
    expect(header?.querySelectorAll('img')).toHaveLength(1)
    expect(within(header as HTMLElement).getByText('Belle Clinique')).toHaveClass('text-brand-name')
  })

  describe('on a phone', () => {
    const desktopWidth = window.innerWidth

    beforeEach(() => {
      window.innerWidth = 375
    })

    afterEach(() => {
      window.innerWidth = desktopWidth
    })

    it('opens the menu from the top bar', async () => {
      mockSignedIn()
      const user = userEvent.setup()
      renderApp('/')

      const topBar = await screen.findByRole('banner')
      expect(within(topBar).getByText('Belle Clinique')).toHaveClass('text-brand-name')
      expect(screen.queryByRole('button', { name: 'Cerrar menú' })).not.toBeInTheDocument()

      await user.click(within(topBar).getByRole('button', { name: 'Abrir menú' }))

      const menu = await screen.findByRole('dialog', { name: 'Menú' })
      expect(within(menu).getByRole('navigation', { name: 'Módulos' })).toBeInTheDocument()
    })

    it('closes the menu after choosing a module', async () => {
      mockSignedIn()
      const user = userEvent.setup()
      renderApp('/')

      await user.click(await screen.findByRole('button', { name: 'Abrir menú' }))
      const menu = await screen.findByRole('dialog', { name: 'Menú' })
      await user.click(within(menu).getByRole('link', { name: 'Inventario' }))

      expect(await screen.findByRole('heading', { name: 'Inventario' })).toBeInTheDocument()
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menú' })).not.toBeInTheDocument())
    })
  })

  it('shows an assistant only Inicio and the modules their role can see', async () => {
    mockApi((url) =>
      url.startsWith('/api/me')
        ? {
            status: 200,
            body: meDocument({
              id: 2,
              name: 'Claudia Mena',
              email: 'claudia@belleclinique.test',
              role: 'Asistente',
              permissions: ['clients.view', 'clients.create', 'reports.view'],
            }),
          }
        : undefined,
    )

    renderApp('/')

    const nav = await screen.findByRole('navigation', { name: 'Módulos' })
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Inicio', 'Pacientes', 'Reportes'])
    expect(within(nav).queryByRole('group', { name: 'Configuración' })).not.toBeInTheDocument()
  })

  it('updates the menu of a signed-in assistant when their permissions change, on coming back to the window', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 24, 10))
    let permissions = ['clients.view']
    mockApi((url) =>
      url.startsWith('/api/me')
        ? { status: 200, body: meDocument({ ...adminUser, role: 'Asistente', permissions }) }
        : undefined,
    )
    renderApp('/')
    const menu = await screen.findByRole('navigation', { name: 'Módulos' })
    expect(within(menu).queryByRole('link', { name: 'Agenda' })).not.toBeInTheDocument()

    permissions = ['clients.view', 'appointments.view']
    vi.setSystemTime(new Date(2026, 11, 24, 10, 1))
    window.dispatchEvent(new Event('visibilitychange'))

    expect(await within(menu).findByRole('link', { name: 'Agenda' })).toBeInTheDocument()
  })

  it('sends to the login screen a session that ended while the app was open', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 24, 10))
    let signedIn = true
    mockApi((url) =>
      url.startsWith('/api/me')
        ? signedIn
          ? { status: 200, body: meDocument(adminUser) }
          : { status: 401 }
        : undefined,
    )
    const { router } = renderApp('/')
    await screen.findByRole('navigation', { name: 'Módulos' })

    signedIn = false
    vi.setSystemTime(new Date(2026, 11, 24, 10, 1))
    window.dispatchEvent(new Event('visibilitychange'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })

  it.each(['signs out', 'loses its session'] as const)(
    'forgets what an account saw when it %s, so the next one never sees it',
    async (ending) => {
      if (ending === 'loses its session') vi.useFakeTimers({ toFake: ['Date'] })
      let signedIn: 'admin' | 'assistant' | null = 'admin'
      const assistant = { id: 2, name: 'Claudia Mena', email: 'claudia@belleclinique.test' }
      const listed = [
        {
          id: 9,
          name: 'Marisol Ortega',
          email: 'marisol@belleclinique.test',
          role: 'Asistente',
          status: 'active',
          last_login_at: null,
        },
      ] as const
      const respond = mockApi((url, init) => {
        if (url.endsWith('/sanctum/csrf-cookie')) return { status: 204 }
        if (url.endsWith('/api/logout') && init?.method === 'POST') {
          signedIn = null
          return { status: 204 }
        }
        if (url.startsWith('/api/login') && init?.method === 'POST') {
          signedIn = 'assistant'
          return { status: 200, body: meDocument({ ...assistant, role: 'Asistente', permissions: [] }) }
        }
        if (url.startsWith('/api/me')) {
          if (signedIn === 'admin') return { status: 200, body: meDocument(adminUser) }
          if (signedIn === 'assistant')
            return { status: 200, body: meDocument({ ...assistant, role: 'Asistente', permissions: [] }) }
          return { status: 401 }
        }
        if (url.startsWith('/api/users')) return { status: 200, body: usersDocument([...listed]) }
        return undefined
      }).getMockImplementation()!
      // The assistant's own request for the list never answers: only a cached copy could fill the screen.
      vi.mocked(fetch).mockImplementation((input, init) =>
        String(input).startsWith('/api/users') && signedIn === 'assistant'
          ? new Promise(() => {})
          : respond(input, init),
      )
      const user = userEvent.setup()
      const { router } = renderApp('/usuarios')
      expect(await screen.findByText('marisol@belleclinique.test')).toBeInTheDocument()

      if (ending === 'signs out') {
        await user.click(screen.getByRole('button', { name: /Adriana Belmonte/ }))
        await user.click(await screen.findByRole('menuitem', { name: 'Cerrar sesión' }))
      } else {
        signedIn = null
        vi.setSystemTime(new Date(Date.now() + 60_000))
        window.dispatchEvent(new Event('visibilitychange'))
      }
      await user.type(await screen.findByLabelText('Correo'), assistant.email)
      await user.type(screen.getByLabelText('Contraseña'), 'secret-password')
      await user.click(screen.getByRole('button', { name: 'Entrar' }))
      await screen.findByRole('button', { name: /Claudia Mena/ })
      await router.navigate({ to: '/usuarios' })

      expect(screen.queryByText('marisol@belleclinique.test')).not.toBeInTheDocument()
    },
  )
})
