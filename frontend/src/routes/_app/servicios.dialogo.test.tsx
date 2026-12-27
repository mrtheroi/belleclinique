import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  meDocument,
  type ServiceFixture,
  serviceDocument,
  servicesDocument,
  validationErrorDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const services: ServiceFixture[] = [
  { id: 1, name: 'Drenaje linfático', area: 'body', duration_minutes: 60, price: 900, is_active: true },
  { id: 2, name: 'Limpieza facial profunda', area: 'facial', duration_minutes: 60, price: 950, is_active: true },
]

type Handler = Parameters<typeof mockApi>[0]

function mockServices(extra: Handler = () => undefined, user: Parameters<typeof meDocument>[0] = me) {
  let listed = services
  return mockApi((url, init) => {
    if (url.startsWith('/api/me')) return { status: 200, body: meDocument(user) }
    const handled = extra(url, init)
    if (handled !== undefined) {
      const saved = handled.body as { data?: { id: string; attributes: Omit<ServiceFixture, 'id'> } } | undefined
      if (handled.status < 300 && saved?.data !== undefined) {
        const service = { id: Number(saved.data.id), ...saved.data.attributes }
        listed = listed.some((each) => each.id === service.id)
          ? listed.map((each) => (each.id === service.id ? service : each))
          : [...listed, service]
      }
      return handled
    }
    if (url === '/api/services') return { status: 200, body: servicesDocument(listed) }
    return undefined
  })
}

function sentTo(fetchMock: ReturnType<typeof mockApi>, path: string, method: string) {
  return fetchMock.mock.calls
    .filter(([input, init]) => String(input) === path && init?.method === method)
    .map(([, init]) => JSON.parse(String(init?.body)))
}

describe('new and edit service dialog', () => {
  it('adds a service to the catalog, as in the design', async () => {
    const user = userEvent.setup()
    const added: ServiceFixture = {
      id: 3,
      name: 'Toxina botulínica',
      area: 'injectable',
      duration_minutes: 30,
      price: 4500.5,
      is_active: true,
    }
    const fetchMock = mockServices((url, init) =>
      url === '/api/services' && init?.method === 'POST' ? { status: 201, body: serviceDocument(added) } : undefined,
    )
    renderApp('/servicios')

    await user.click(await screen.findByRole('button', { name: 'Nuevo servicio' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo servicio' })
    expect(dialog).toHaveTextContent('Aparecerá en la Agenda y en Ventas.')
    expect(within(dialog).getByLabelText('Duración (minutos)')).toHaveValue(60)
    expect(within(dialog).getByRole('combobox', { name: 'Área' })).toHaveTextContent('Elige un área')

    await user.type(within(dialog).getByLabelText('Nombre'), 'Toxina botulínica')
    await user.click(within(dialog).getByRole('combobox', { name: 'Área' }))
    await user.click(await screen.findByRole('option', { name: 'Inyectable' }))
    await user.clear(within(dialog).getByLabelText('Duración (minutos)'))
    await user.type(within(dialog).getByLabelText('Duración (minutos)'), '30')
    await user.type(within(dialog).getByLabelText('Precio (pesos)'), '4500.50')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar servicio' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Toxina botulínica ya se puede agendar')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('row', { name: /Toxina botulínica/ })).toHaveTextContent('$4,500.50')
    expect(sentTo(fetchMock, '/api/services', 'POST')).toEqual([
      {
        data: {
          type: 'services',
          attributes: { name: 'Toxina botulínica', area: 'injectable', duration_minutes: 30, price: 4500.5 },
        },
      },
    ])
  })

  it('says under each field what the server did not take, and keeps what was typed', async () => {
    const user = userEvent.setup()
    const fetchMock = mockServices((url, init) =>
      url === '/api/services' && init?.method === 'POST'
        ? {
            status: 422,
            body: validationErrorDocument({
              name: 'Ya hay un servicio con ese nombre.',
              area: 'Elige un área.',
              duration_minutes: 'De 15 a 240 minutos, de 5 en 5.',
              price: 'Escribe el precio.',
            }),
          }
        : undefined,
    )
    renderApp('/servicios')

    await user.click(await screen.findByRole('button', { name: 'Nuevo servicio' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo servicio' })
    await user.type(within(dialog).getByLabelText('Nombre'), 'Limpieza facial profunda')
    await user.clear(within(dialog).getByLabelText('Duración (minutos)'))
    await user.type(within(dialog).getByLabelText('Duración (minutos)'), '32')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar servicio' }))

    expect(await within(dialog).findByText('Ya hay un servicio con ese nombre.')).toBeInTheDocument()
    expect(within(dialog).getByText('Elige un área.')).toBeInTheDocument()
    expect(within(dialog).getByText('De 15 a 240 minutos, de 5 en 5.')).toBeInTheDocument()
    expect(within(dialog).getByText('Escribe el precio.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nombre')).toHaveValue('Limpieza facial profunda')
    expect(within(dialog).getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true')
    expect(sentTo(fetchMock, '/api/services', 'POST')).toEqual([
      {
        data: {
          type: 'services',
          attributes: { name: 'Limpieza facial profunda', area: null, duration_minutes: 32, price: null },
        },
      },
    ])
  })

  it('says when the service could not be saved for another reason', async () => {
    const user = userEvent.setup()
    mockServices((url, init) => (url === '/api/services' && init?.method === 'POST' ? { status: 500 } : undefined))
    renderApp('/servicios')

    await user.click(await screen.findByRole('button', { name: 'Nuevo servicio' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo servicio' })
    await user.type(within(dialog).getByLabelText('Nombre'), 'Toxina botulínica')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar servicio' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'No pudimos guardar el cambio. Inténtalo de nuevo.',
    )
    expect(within(dialog).getByLabelText('Nombre')).toHaveValue('Toxina botulínica')
  })

  it('corrects a service from its name, as in the design', async () => {
    const user = userEvent.setup()
    const corrected: ServiceFixture = { ...services[1]!, name: 'Limpieza facial', duration_minutes: 75, price: 1000 }
    const fetchMock = mockServices((url, init) =>
      url === '/api/services/2' && init?.method === 'PATCH'
        ? { status: 200, body: serviceDocument(corrected) }
        : undefined,
    )
    renderApp('/servicios')

    await user.click(await screen.findByRole('button', { name: 'Limpieza facial profunda' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar servicio' })
    expect(dialog).toHaveTextContent('Las citas ya agendadas conservan su duración y su precio.')
    expect(within(dialog).getByLabelText('Nombre')).toHaveValue('Limpieza facial profunda')
    expect(within(dialog).getByRole('combobox', { name: 'Área' })).toHaveTextContent('Facial')
    expect(within(dialog).getByLabelText('Duración (minutos)')).toHaveValue(60)
    expect(within(dialog).getByLabelText('Precio (pesos)')).toHaveValue(950)

    await user.clear(within(dialog).getByLabelText('Nombre'))
    await user.type(within(dialog).getByLabelText('Nombre'), 'Limpieza facial')
    await user.clear(within(dialog).getByLabelText('Duración (minutos)'))
    await user.type(within(dialog).getByLabelText('Duración (minutos)'), '75')
    await user.clear(within(dialog).getByLabelText('Precio (pesos)'))
    await user.type(within(dialog).getByLabelText('Precio (pesos)'), '1000')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Servicio actualizado')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('row', { name: /Limpieza facial.*75 min/ })).toHaveTextContent('$1,000')
    expect(sentTo(fetchMock, '/api/services/2', 'PATCH')).toEqual([
      {
        data: {
          type: 'services',
          id: '2',
          attributes: { name: 'Limpieza facial', area: 'facial', duration_minutes: 75, price: 1000 },
        },
      },
    ])
  })

  it('offers adding and correcting only to whoever has those permissions', async () => {
    mockServices(undefined, { ...me, role: 'Asistente', permissions: ['services.view', 'services.create'] })
    renderApp('/servicios')

    expect(await screen.findByText('Limpieza facial profunda')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nuevo servicio' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Limpieza facial profunda' })).not.toBeInTheDocument()
  })

  it('does not offer a new service to whoever can only see them', async () => {
    mockServices(undefined, { ...me, role: 'Asistente', permissions: ['services.view'] })
    renderApp('/servicios')

    expect(await screen.findByText('Limpieza facial profunda')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nuevo servicio' })).not.toBeInTheDocument()
  })

  it('starts a new service in the area of the tab the list is on', async () => {
    const user = userEvent.setup()
    mockServices()
    renderApp('/servicios')

    await user.click(await screen.findByRole('tab', { name: 'Corporales (1)' }))
    await user.click(screen.getByRole('button', { name: 'Nuevo servicio' }))

    const dialog = await screen.findByRole('dialog', { name: 'Nuevo servicio' })
    expect(within(dialog).getByRole('combobox', { name: 'Área' })).toHaveTextContent('Corporal')
  })

  it('warns when no specialist attends the chosen area yet', async () => {
    const user = userEvent.setup()
    const facialOnly = {
      data: [
        {
          type: 'specialists',
          id: '7',
          attributes: { name: 'Paola Ríos', areas: ['facial'], room: 'Cabina 2', patients: 1 },
        },
      ],
      links: { self: 'http://localhost:8000/api/specialists' },
    }
    mockServices((url) => (url === '/api/specialists' ? { status: 200, body: facialOnly } : undefined))
    renderApp('/servicios')

    await user.click(await screen.findByRole('button', { name: 'Nuevo servicio' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo servicio' })
    const area = within(dialog).getByRole('combobox', { name: 'Área' })

    await user.click(area)
    await user.click(await screen.findByRole('option', { name: 'Corporal' }))
    expect(await within(dialog).findByText('Ninguna especialista atiende esta área todavía.')).toBeInTheDocument()

    await user.click(area)
    await user.click(await screen.findByRole('option', { name: 'Facial' }))
    expect(within(dialog).queryByText('Ninguna especialista atiende esta área todavía.')).not.toBeInTheDocument()
  })

  it('gives no hint, and does not ask for the specialists, to whoever cannot see patients', async () => {
    const user = userEvent.setup()
    const fetchMock = mockServices(undefined, {
      ...me,
      role: 'Asistente',
      permissions: ['services.view', 'services.create'],
    })
    renderApp('/servicios')

    await user.click(await screen.findByRole('button', { name: 'Nuevo servicio' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo servicio' })
    await user.click(within(dialog).getByRole('combobox', { name: 'Área' }))
    await user.click(await screen.findByRole('option', { name: 'Corporal' }))

    expect(within(dialog).queryByText('Ninguna especialista atiende esta área todavía.')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input]) => String(input).startsWith('/api/specialists'))).toBe(false)
  })
})
