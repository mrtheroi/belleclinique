import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { meDocument, validationErrorDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('access screen', () => {
  it('sends a visitor without a session to the access screen', async () => {
    mockApi((url) =>
      url.startsWith('/api/me')
        ? { status: 401, body: { errors: [{ status: '401', title: 'Unauthorized', detail: 'Unauthenticated.' }] } }
        : undefined,
    )

    const { router } = renderApp('/')

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('signs in with valid credentials and lands on the home page', async () => {
    let signedIn = false
    const fetchMock = mockApi((url, init) => {
      if (url.endsWith('/sanctum/csrf-cookie')) return { status: 204 }
      if (url.startsWith('/api/login') && init?.method === 'POST') {
        signedIn = true
        return { status: 200, body: meDocument({ id: 1, name: 'Adriana Belmonte', email: 'admin@belleclinique.test' }) }
      }
      if (url.startsWith('/api/me')) {
        return signedIn
          ? { status: 200, body: meDocument({ id: 1, name: 'Adriana Belmonte', email: 'admin@belleclinique.test' }) }
          : { status: 401, body: { errors: [{ status: '401', title: 'Unauthorized', detail: 'Unauthenticated.' }] } }
      }
      return undefined
    })
    const user = userEvent.setup()
    const { router } = renderApp('/login')

    await user.type(await screen.findByLabelText('Correo'), 'admin@belleclinique.test')
    await user.type(screen.getByLabelText('Contraseña'), 'secret-password')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    const calls = fetchMock.mock.calls.map(([input]) => String(input))
    expect(calls.indexOf('/sanctum/csrf-cookie')).toBeLessThan(calls.indexOf('/api/login?include=roles'))
    const loginCall = fetchMock.mock.calls.find(([input]) => String(input) === '/api/login?include=roles')
    expect(new Headers(loginCall?.[1]?.headers).get('Content-Type')).toBe('application/vnd.api+json')
    expect(new Headers(loginCall?.[1]?.headers).get('Accept')).toBe('application/vnd.api+json')
    expect(JSON.parse(String(loginCall?.[1]?.body))).toEqual({
      data: { type: 'sessions', attributes: { email: 'admin@belleclinique.test', password: 'secret-password' } },
    })
  })

  it('explains how to continue when the credentials are rejected', async () => {
    mockApi((url, init) => {
      if (url.endsWith('/sanctum/csrf-cookie')) return { status: 204 }
      if (url.startsWith('/api/login') && init?.method === 'POST') {
        return {
          status: 422,
          body: validationErrorDocument({ email: 'These credentials do not match our records.' }),
        }
      }
      if (url.startsWith('/api/me'))
        return { status: 401, body: { errors: [{ status: '401', title: 'Unauthorized', detail: 'Unauthenticated.' }] } }
      return undefined
    })
    const user = userEvent.setup()
    const { router } = renderApp('/login')

    await user.type(await screen.findByLabelText('Correo'), 'admin@belleclinique.test')
    await user.type(screen.getByLabelText('Contraseña'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(
      await screen.findByText('El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Correo')).toHaveAttribute('aria-invalid', 'true')
    expect(router.state.location.pathname).toBe('/login')
  })

  it('tells the user to retry when the system cannot be reached', async () => {
    mockApi((url) => {
      if (url.endsWith('/sanctum/csrf-cookie'))
        return {
          status: 500,
          body: { errors: [{ status: '500', title: 'Internal Server Error', detail: 'Server Error' }] },
        }
      if (url.startsWith('/api/me'))
        return { status: 401, body: { errors: [{ status: '401', title: 'Unauthorized', detail: 'Unauthenticated.' }] } }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/login')

    await user.type(await screen.findByLabelText('Correo'), 'admin@belleclinique.test')
    await user.type(screen.getByLabelText('Contraseña'), 'secret-password')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(
      await screen.findByText('No pudimos conectar con el sistema. Inténtalo de nuevo en unos minutos.'),
    ).toBeInTheDocument()
  })

  it('asks the user to wait a minute after too many failed attempts', async () => {
    mockApi((url, init) => {
      if (url.endsWith('/sanctum/csrf-cookie')) return { status: 204 }
      if (url.startsWith('/api/login') && init?.method === 'POST') {
        return {
          status: 429,
          body: {
            errors: [
              {
                status: '429',
                title: 'Too Many Requests',
                detail: 'Too many login attempts. Please try again in 60 seconds.',
              },
            ],
          },
        }
      }
      if (url.startsWith('/api/me'))
        return { status: 401, body: { errors: [{ status: '401', title: 'Unauthorized', detail: 'Unauthenticated.' }] } }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/login')

    await user.type(await screen.findByLabelText('Correo'), 'admin@belleclinique.test')
    await user.type(screen.getByLabelText('Contraseña'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(
      await screen.findByText('Hiciste tres intentos fallidos. Espera un minuto e inténtalo de nuevo.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByText('No pudimos conectar con el sistema. Inténtalo de nuevo en unos minutos.'),
    ).not.toBeInTheDocument()
  })
})
