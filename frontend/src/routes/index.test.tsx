import { screen } from '@testing-library/react'
import { mockApi, renderApp } from '@/test/render-app'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('home route', () => {
  it('shows the clinic name to a user with a session', async () => {
    mockApi((url) =>
      url.endsWith('/api/me')
        ? { status: 200, body: { data: { id: 1, name: 'Adriana Belmonte', email: 'admin@belleclinique.test' } } }
        : undefined,
    )

    const { router } = renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Belle Clinique' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })
})
