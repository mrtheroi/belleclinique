import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi, renderApp } from '@/test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('unreachable system', () => {
  it('explains the problem and lets the user retry when the API cannot be reached', async () => {
    let backendUp = false
    mockApi((url) => {
      if (!url.startsWith('/api/me')) return undefined
      return backendUp ? { status: 401, body: { errors: [{ status: '401', title: 'Unauthorized', detail: 'Unauthenticated.' }] } } : { status: 502 }
    })
    const user = userEvent.setup()
    renderApp('/')

    expect(
      await screen.findByText('No pudimos conectar con el sistema. Inténtalo de nuevo en unos minutos.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Something went wrong!')).not.toBeInTheDocument()

    backendUp = true
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
  })
})
