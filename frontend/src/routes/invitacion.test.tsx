import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { validationErrorDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const link = '/invitacion?token=abc123&email=paola%40belleclinique.test'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('invitation page', () => {
  it('creates the password and sends the person to the login screen', async () => {
    const fetchMock = mockApi((url, init) => {
      if (url.endsWith('/sanctum/csrf-cookie')) return { status: 204 }
      if (url.endsWith('/api/invitations/accept') && init?.method === 'POST') return { status: 204 }
      return undefined
    })
    const user = userEvent.setup()
    const { router } = renderApp(link)

    expect(await screen.findByRole('heading', { name: 'Crea tu contraseña' })).toBeInTheDocument()
    expect(screen.getByText('paola@belleclinique.test')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Contraseña'), 'mi-contraseña-segura')
    await user.type(screen.getByLabelText('Confirma tu contraseña'), 'mi-contraseña-segura')
    await user.click(screen.getByRole('button', { name: 'Crear mi contraseña' }))

    expect(await screen.findByText('Tu contraseña está lista. Ya puedes entrar.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    const calls = fetchMock.mock.calls.map(([input]) => String(input))
    expect(calls.indexOf('/sanctum/csrf-cookie')).toBeLessThan(calls.indexOf('/api/invitations/accept'))
    const accept = fetchMock.mock.calls.find(([input]) => String(input) === '/api/invitations/accept')
    expect(JSON.parse(String(accept?.[1]?.body))).toEqual({
      data: {
        type: 'invitations',
        attributes: {
          email: 'paola@belleclinique.test',
          token: 'abc123',
          password: 'mi-contraseña-segura',
          password_confirmation: 'mi-contraseña-segura',
        },
      },
    })
  })

  it('explains what the password needs', async () => {
    mockApi((url, init) => {
      if (url.endsWith('/sanctum/csrf-cookie')) return { status: 204 }
      if (url.endsWith('/api/invitations/accept') && init?.method === 'POST') {
        return { status: 422, body: validationErrorDocument({ password: 'Usa al menos 8 caracteres.' }) }
      }
      return undefined
    })
    const user = userEvent.setup()
    const { router } = renderApp(link)

    await user.type(await screen.findByLabelText('Contraseña'), 'corta')
    await user.click(screen.getByRole('button', { name: 'Crear mi contraseña' }))

    expect(await screen.findByText('Usa al menos 8 caracteres.')).toBeInTheDocument()
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('aria-invalid', 'true')
    expect(router.state.location.pathname).toBe('/invitacion')
  })

  it('explains that a link no longer works', async () => {
    const message = 'Este enlace ya no sirve. Pide a Administración que te reenvíe la invitación.'
    mockApi((url, init) => {
      if (url.endsWith('/sanctum/csrf-cookie')) return { status: 204 }
      if (url.endsWith('/api/invitations/accept') && init?.method === 'POST') {
        return { status: 422, body: validationErrorDocument({ token: message }) }
      }
      return undefined
    })
    const user = userEvent.setup()
    renderApp(link)

    await user.type(await screen.findByLabelText('Contraseña'), 'mi-contraseña-segura')
    await user.type(screen.getByLabelText('Confirma tu contraseña'), 'mi-contraseña-segura')
    await user.click(screen.getByRole('button', { name: 'Crear mi contraseña' }))

    expect(await screen.findByText(message)).toBeInTheDocument()
  })

  it('explains a link that is missing its data without calling the system', async () => {
    const fetchMock = mockApi(() => undefined)

    renderApp('/invitacion')

    expect(
      await screen.findByText('Este enlace ya no sirve. Pide a Administración que te reenvíe la invitación.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Crear mi contraseña' })).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
