import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { meDocument, type ServiceFixture, serviceDocument, servicesDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const services: ServiceFixture[] = [
  { id: 1, name: 'Drenaje linfático', area: 'body', duration_minutes: 60, price: 900, is_active: true },
  { id: 2, name: 'Limpieza facial profunda', area: 'facial', duration_minutes: 60, price: 950, is_active: true },
  { id: 3, name: 'Relleno de labios', area: 'injectable', duration_minutes: 45, price: 5800, is_active: false },
  { id: 4, name: 'Valoración médica', area: 'injectable', duration_minutes: 30, price: 1250.5, is_active: true },
]

function mockServices(user: Parameters<typeof meDocument>[0] = me) {
  return mockApi((url) => {
    if (url.startsWith('/api/me')) return { status: 200, body: meDocument(user) }
    if (url === '/api/services') return { status: 200, body: servicesDocument(services) }
    return undefined
  })
}

function rows() {
  return within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    )
}

describe('services screen', () => {
  it('lists every service with its area, duration, price and state, as in the design', async () => {
    mockServices()

    renderApp('/servicios')

    expect(await screen.findByRole('heading', { name: 'Servicios' })).toBeInTheDocument()
    expect(await screen.findByText('3 activos de 4')).toBeInTheDocument()
    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Servicio', 'Área', 'Duración', 'Precio', 'Estado'])
    expect(rows()).toEqual([
      ['Drenaje linfático', 'Corporal', '60 min', '$900', 'Activo'],
      ['Limpieza facial profunda', 'Facial', '60 min', '$950', 'Activo'],
      ['Relleno de labios', 'Inyectable', '45 min', '$5,800', 'Inactivo'],
      ['Valoración médica', 'Inyectable', '30 min', '$1,250.50', 'Activo'],
    ])
  })

  it('finds a service by name, whatever its capitals and accents', async () => {
    const user = userEvent.setup()
    mockServices()
    renderApp('/servicios')

    const search = await screen.findByRole('searchbox', { name: 'Buscar servicio' })
    await user.type(search, 'VALORACION')
    expect(rows().map(([name]) => name)).toEqual(['Valoración médica'])

    await user.clear(search)
    await user.type(search, 'masaje')
    expect(screen.queryByRole('row', { name: /Valoración/ })).not.toBeInTheDocument()
    expect(screen.getByText('Ningún servicio coincide con “masaje”.')).toBeInTheDocument()
  })

  it('shows one area at a time, with how many services each has', async () => {
    const user = userEvent.setup()
    mockServices({ ...me, role: 'Asistente', permissions: ['services.view'] })
    renderApp('/servicios')

    const tabs = await screen.findByRole('tablist')
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((tab) => tab.textContent),
    ).toEqual(['Todos', 'Faciales (1)', 'Inyectables (2)', 'Corporales (1)'])
    expect(within(tabs).getByRole('tab', { name: 'Todos' })).toHaveAttribute('aria-selected', 'true')

    await user.click(within(tabs).getByRole('tab', { name: 'Inyectables (2)' }))
    expect(rows().map(([name]) => name)).toEqual(['Relleno de labios', 'Valoración médica'])

    await user.type(screen.getByRole('searchbox', { name: 'Buscar servicio' }), 'limpieza')
    expect(screen.getByText('Ningún servicio coincide con “limpieza”.')).toBeInTheDocument()
  })

  it('says when an area has no services yet', async () => {
    const user = userEvent.setup()
    mockApi((url) => {
      if (url.startsWith('/api/me')) return { status: 200, body: meDocument(me) }
      if (url === '/api/services') return { status: 200, body: servicesDocument(services.slice(0, 2)) }
      return undefined
    })
    renderApp('/servicios')

    await user.click(await screen.findByRole('tab', { name: 'Inyectables (0)' }))
    expect(screen.getByText('Todavía no hay servicios en esta área.')).toBeInTheDocument()
  })

  it('switches a service off and on for whoever can edit services, and says so', async () => {
    const user = userEvent.setup()
    const fetchMock = mockApi((url, init) => {
      if (url.startsWith('/api/me')) return { status: 200, body: meDocument(me) }
      if (url === '/api/services') return { status: 200, body: servicesDocument(services) }
      if (url === '/api/services/2' && init?.method === 'PATCH')
        return { status: 200, body: serviceDocument({ ...services[1]!, is_active: false }) }
      if (url === '/api/services/3' && init?.method === 'PATCH')
        return { status: 200, body: serviceDocument({ ...services[2]!, is_active: true }) }
      return undefined
    })
    renderApp('/servicios')

    const cleaning = await screen.findByRole('switch', { name: 'Limpieza facial profunda activo' })
    expect(cleaning).toBeChecked()
    await user.click(cleaning)

    expect(await screen.findByRole('status')).toHaveTextContent('Limpieza facial profunda ya no se ofrece.')
    expect(cleaning).not.toBeChecked()
    expect(screen.getByRole('row', { name: /Limpieza facial profunda/ })).toHaveTextContent('Inactivo')
    expect(screen.getByText('2 activos de 4')).toBeInTheDocument()

    await user.click(screen.getByRole('switch', { name: 'Relleno de labios activo' }))

    expect(await screen.findByText('Relleno de labios ya se puede agendar')).toBeInTheDocument()
    expect(screen.getByText('3 activos de 4')).toBeInTheDocument()
    const sent = (id: string) =>
      fetchMock.mock.calls
        .filter(([input, init]) => String(input) === `/api/services/${id}` && init?.method === 'PATCH')
        .map(([, init]) => JSON.parse(String(init?.body)))
    expect(sent('2')).toEqual([{ data: { type: 'services', id: '2', attributes: { is_active: false } } }])
    expect(sent('3')).toEqual([{ data: { type: 'services', id: '3', attributes: { is_active: true } } }])
  })

  it('shows the state without a switch to whoever can only see services', async () => {
    mockServices({ ...me, role: 'Asistente', permissions: ['services.view'] })
    renderApp('/servicios')

    expect(await screen.findByRole('row', { name: /Relleno de labios/ })).toHaveTextContent('Inactivo')
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })

  it('leaves the switch as it was when the change cannot be saved', async () => {
    const user = userEvent.setup()
    mockApi((url, init) => {
      if (url.startsWith('/api/me')) return { status: 200, body: meDocument(me) }
      if (url === '/api/services') return { status: 200, body: servicesDocument(services) }
      if (init?.method === 'PATCH') return { status: 500 }
      return undefined
    })
    renderApp('/servicios')

    const cleaning = await screen.findByRole('switch', { name: 'Limpieza facial profunda activo' })
    await user.click(cleaning)

    expect(await screen.findByText('No pudimos guardar el cambio. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(cleaning).toBeChecked()
    expect(screen.getByText('3 activos de 4')).toBeInTheDocument()
  })
})
