import { screen } from '@testing-library/react'
import { meDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('home route', () => {
  it('shows the Inicio module to a user with a session', async () => {
    mockApi((url) =>
      url.startsWith('/api/me')
        ? { status: 200, body: meDocument({ id: 1, name: 'Adriana Belmonte', email: 'admin@belleclinique.test' }) }
        : undefined,
    )

    const { router } = renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })
})
