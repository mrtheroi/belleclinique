import { apiRequest } from './api-client'

function stubFetch() {
  const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response('{}'))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('calls the backend set in VITE_API_URL', async () => {
  vi.stubEnv('VITE_API_URL', 'https://back.example.test/')
  const fetchMock = stubFetch()

  await apiRequest('/api/me')

  expect(String(fetchMock.mock.calls[0]?.[0])).toBe('https://back.example.test/api/me')
})

it('keeps the path relative when no backend is set, as the dev proxy expects', async () => {
  vi.stubEnv('VITE_API_URL', '')
  const fetchMock = stubFetch()

  await apiRequest('/api/me')

  expect(String(fetchMock.mock.calls[0]?.[0])).toBe('/api/me')
})
