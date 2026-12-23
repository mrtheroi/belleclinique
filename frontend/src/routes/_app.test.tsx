import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi, renderApp } from '@/test/render-app'

const adminUser = { id: 1, name: 'Adriana Belmonte', email: 'admin@belleclinique.test' }

function mockSignedIn() {
  return mockApi((url) =>
    url.endsWith('/api/me') ? { status: 200, body: { data: adminUser } } : undefined,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('app shell', () => {
  it('shows the module menu grouped as in the design', async () => {
    mockSignedIn()

    renderApp('/')

    const menu = await screen.findByRole('navigation', { name: 'Módulos' })
    const groups = {
      Operación: ['Inicio', 'Agenda', 'Clientes', 'Expedientes'],
      Negocio: ['Ventas y caja', 'Inventario', 'Reportes'],
      Configuración: ['Usuarios', 'Roles y permisos'],
    }
    for (const [group, modules] of Object.entries(groups)) {
      const section = within(menu).getByRole('group', { name: group })
      expect(within(section).getAllByRole('link').map((link) => link.textContent)).toEqual(modules)
    }
  })

  it('marks only the current module as selected', async () => {
    mockSignedIn()

    renderApp('/agenda')

    expect(await screen.findByRole('heading', { name: 'Agenda' })).toBeInTheDocument()
    const menu = screen.getByRole('navigation', { name: 'Módulos' })
    const agenda = within(menu).getByRole('link', { name: 'Agenda' })
    expect(agenda).toHaveAttribute('aria-current', 'page')
    expect(agenda).toHaveAttribute('data-active', 'true')
    const others = within(menu).getAllByRole('link').filter((link) => link !== agenda)
    for (const link of others) {
      expect(link).not.toHaveAttribute('aria-current')
      expect(link).not.toHaveAttribute('data-active')
    }
  })

  it('sends a visitor without a session from a module to the login screen', async () => {
    mockApi((url) => (url.endsWith('/api/me') ? { status: 401 } : undefined))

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
      if (url.endsWith('/api/me')) {
        return signedIn ? { status: 200, body: { data: adminUser } } : { status: 401 }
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

  it('shows the clinic logo and collapses the menu with its toggle', async () => {
    mockSignedIn()
    const user = userEvent.setup()
    const { container } = renderApp('/')

    expect(await screen.findByRole('img', { name: 'Belle Clinique' })).toBeInTheDocument()
    const sidebar = container.querySelector('[data-slot="sidebar"][data-state]')
    expect(sidebar).toHaveAttribute('data-state', 'expanded')

    await user.click(screen.getByRole('button', { name: 'Mostrar u ocultar menú' }))

    expect(sidebar).toHaveAttribute('data-state', 'collapsed')
  })
})
