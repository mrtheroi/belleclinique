import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  clientDocument,
  clientFixture,
  clientsDocument,
  meDocument,
  type ClientFixture,
  sentDocument,
  validationErrorDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const clients: ClientFixture[] = [
  clientFixture({ id: 1, name: 'Ana López', phone: '3398765432', email: 'ana@example.com', age: 29 }),
  clientFixture({
    id: 2,
    name: 'Lucía Fernández Ortiz',
    phone: '5512345678',
    email: 'lucia@example.com',
    age: 36,
    allergies: 'Penicilina',
  }),
]

type Handler = Parameters<typeof mockApi>[0]

function pathOf(url: string): string {
  return url.split('?')[0] ?? url
}

function mockClientsApi(extra: Handler = () => undefined) {
  return mockApi((url, init) => {
    const handled = extra(url, init)
    if (handled !== undefined) return handled
    if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
    if (pathOf(url) === '/api/clients' && (init?.method ?? 'GET') === 'GET')
      return { status: 200, body: clientsDocument(clients) }
    return undefined
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('clients screen', () => {
  it('lists the clients with the columns of the design', async () => {
    const fetchMock = mockClientsApi()
    renderApp('/clientes')

    expect(await screen.findByRole('heading', { name: 'Clientes' })).toBeInTheDocument()
    expect(await screen.findByText('2 clientes registrados')).toBeInTheDocument()
    const table = screen.getByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Cliente', 'Teléfono', 'Alergias', 'Cita de hoy', 'Última visita', 'Visitas'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(
      rows.map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      ),
    ).toEqual([
      ['ALAna Lópezana@example.com', '33 9876 5432', 'Ninguna', 'Sin cita', 'Primera visita', '0'],
      ['LFLucía Fernández Ortizlucia@example.com', '55 1234 5678', 'Penicilina', 'Sin cita', 'Primera visita', '0'],
    ])
    const listCall = fetchMock.mock.calls.map(([input]) => String(input)).find((url) => pathOf(url) === '/api/clients')
    expect(Object.fromEntries(new URL(listCall ?? '', 'http://localhost').searchParams)).toEqual({
      'page[number]': '1',
      'page[size]': '25',
    })
  })

  it('shows the allergies only to people whose role can see the clinical records', async () => {
    mockApi((url) => {
      if (pathOf(url) === '/api/me')
        return { status: 200, body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view'] }) }
      if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument(clients) }
      return undefined
    })
    renderApp('/clientes')

    const table = await screen.findByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Cliente', 'Teléfono', 'Cita de hoy', 'Última visita', 'Visitas'])
    expect(within(table).queryByText('Penicilina')).not.toBeInTheDocument()
  })

  it('searches by name or phone and says so when nobody matches', async () => {
    const fetchMock = mockClientsApi((url) => {
      const search = new URL(url, 'http://localhost').searchParams.get('filter[search]')
      if (search === 'lucia') return { status: 200, body: clientsDocument([clients[1] as ClientFixture]) }
      if (search === 'zoe') return { status: 200, body: clientsDocument([]) }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/clientes')

    const search = await screen.findByRole('searchbox', { name: 'Buscar por nombre o teléfono' })
    await user.type(search, 'lucia')
    await waitFor(() => expect(screen.queryByText('Ana López')).not.toBeInTheDocument())
    expect(screen.getByText('Lucía Fernández Ortiz')).toBeInTheDocument()
    expect(screen.getByText('2 clientes registrados')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'zoe')
    expect(
      await screen.findByText('Nadie coincide con “zoe”. Revisa el nombre o prueba con el teléfono.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    const searches = fetchMock.mock.calls
      .map(([input]) => new URL(String(input), 'http://localhost').searchParams.get('filter[search]'))
      .filter((value) => value !== null)
    expect(searches).toEqual(['lucia', 'zoe'])
  })

  it('speaks of one client in the singular', async () => {
    mockClientsApi((url) =>
      pathOf(url) === '/api/clients'
        ? { status: 200, body: clientsDocument([clients[0] as ClientFixture]) }
        : undefined,
    )
    renderApp('/clientes')

    expect(await screen.findByText('1 cliente registrado')).toBeInTheDocument()
  })

  it('registers a new client with every personal field of the clinical history', async () => {
    const created = clientFixture({
      id: 3,
      name: 'Mariana Ruiz Soto',
      phone: '5598765432',
      email: 'mariana@example.com',
    })
    const fetchMock = mockClientsApi((url, init) =>
      pathOf(url) === '/api/clients' && init?.method === 'POST'
        ? { status: 201, body: clientDocument(created) }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/clientes')

    await user.click(await screen.findByRole('button', { name: 'Nuevo cliente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo cliente' })
    const form = within(dialog)
    await user.type(form.getByLabelText('Nombre completo'), 'Mariana Ruiz Soto')
    await user.type(form.getByLabelText('Fecha de nacimiento'), '1988-03-02')
    await user.click(form.getByRole('radio', { name: 'Soltero(a)' }))
    await user.type(form.getByLabelText('Profesión'), 'Arquitecta')
    await user.type(form.getByLabelText('Lengua'), 'Español')
    await user.type(form.getByLabelText('Religión'), 'Ninguna')
    await user.type(form.getByLabelText('Domicilio'), 'Calle Roble 8, Col. Jardines')
    await user.type(form.getByLabelText('Alergias'), 'Ninguna')
    await user.type(form.getByLabelText('Teléfono'), '55 9876 5432')
    await user.type(form.getByLabelText('Correo'), 'mariana@example.com')
    await user.click(form.getByRole('button', { name: 'Guardar cliente' }))

    expect(await screen.findByText('Mariana Ruiz Soto se agregó a clientes')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const posts = fetchMock.mock.calls.filter(
      ([input, init]) => pathOf(String(input)) === '/api/clients' && init?.method === 'POST',
    )
    expect(posts.map(([, init]) => JSON.parse(String(init?.body)))).toEqual([
      {
        data: {
          type: 'clients',
          attributes: {
            name: 'Mariana Ruiz Soto',
            birth_date: '1988-03-02',
            marital_status: 'single',
            occupation: 'Arquitecta',
            language: 'Español',
            religion: 'Ninguna',
            address: 'Calle Roble 8, Col. Jardines',
            allergies: 'Ninguna',
            phone: '5598765432',
            email: 'mariana@example.com',
          },
        },
      },
    ])
  })

  it('shows the message of each field the server rejects', async () => {
    mockClientsApi((url, init) =>
      pathOf(url) === '/api/clients' && init?.method === 'POST'
        ? {
            status: 422,
            body: validationErrorDocument({
              name: 'Escribe nombre y apellido.',
              phone: 'El teléfono debe tener 10 dígitos.',
            }),
          }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/clientes')

    await user.click(await screen.findByRole('button', { name: 'Nuevo cliente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo cliente' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cliente' }))

    expect(await within(dialog).findByText('Escribe nombre y apellido.')).toBeInTheDocument()
    expect(within(dialog).getByText('El teléfono debe tener 10 dígitos.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nombre completo')).toHaveAttribute('aria-invalid', 'true')
  })

  it('offers the new client form only to people whose role can create clients', async () => {
    mockClientsApi((url) =>
      pathOf(url) === '/api/me'
        ? { status: 200, body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view'] }) }
        : undefined,
    )
    renderApp('/clientes')

    expect(await screen.findByText('2 clientes registrados')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nuevo cliente' })).not.toBeInTheDocument()
  })

  it('says so inside the form when the client cannot be saved', async () => {
    mockClientsApi((url, init) =>
      pathOf(url) === '/api/clients' && init?.method === 'POST' ? { status: 500 } : undefined,
    )
    const user = userEvent.setup()
    renderApp('/clientes')

    await user.click(await screen.findByRole('button', { name: 'Nuevo cliente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo cliente' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cliente' }))

    expect(await within(dialog).findByText('No pudimos guardar al cliente. Inténtalo de nuevo.')).toBeInTheDocument()
  })

  it('moves between pages when there are more clients than fit in one', async () => {
    mockClientsApi((url) => {
      if (pathOf(url) !== '/api/clients') return undefined
      const page = new URL(url, 'http://localhost').searchParams.get('page[number]')
      return page === '2'
        ? {
            status: 200,
            body: clientsDocument([clientFixture({ id: 26, name: 'Zoe Vargas' })], {
              current_page: 2,
              total: 26,
              last_page: 2,
            }),
          }
        : { status: 200, body: clientsDocument(clients, { total: 26, last_page: 2 }) }
    })
    const user = userEvent.setup()
    renderApp('/clientes')

    expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText('Zoe Vargas')).toBeInTheDocument()
    expect(screen.getByText('Página 2 de 2')).toBeInTheDocument()
    expect(screen.getByText('26 clientes registrados')).toBeInTheDocument()
  })

  it('takes at most 10 digits in the phone and shows them as a phone number', async () => {
    mockClientsApi()
    const user = userEvent.setup()
    renderApp('/clientes')

    await user.click(await screen.findByRole('button', { name: 'Nuevo cliente' }))
    const phone = within(await screen.findByRole('dialog', { name: 'Nuevo cliente' })).getByLabelText('Teléfono')
    await user.type(phone, '55a1234-5678999')

    expect(phone).toHaveValue('55 1234 5678')
    expect(phone).toHaveAttribute('inputmode', 'numeric')
    expect(phone).toHaveAttribute('placeholder', '55 1234 5678')
  })
})

describe('personal data dialog', () => {
  it('opens from the name with the personal data of the clinical history', async () => {
    mockClientsApi()
    const user = userEvent.setup()
    renderApp('/clientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))

    const dialog = await screen.findByRole('dialog', { name: 'Datos personales' })
    expect(within(dialog).getByText('Revísalos con el cliente en cada visita.')).toBeInTheDocument()
    expect(within(dialog).getByText('Lucía Fernández Ortiz')).toBeInTheDocument()
    expect(within(dialog).getByText('0 visitas')).toBeInTheDocument()
    expect(within(dialog).getByText('Alergia: Penicilina')).toBeInTheDocument()
    const rows = within(dialog)
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent])
    expect(rows).toEqual([
      ['Teléfono', '55 1234 5678'],
      ['Correo', 'lucia@example.com'],
      ['Fecha de nacimiento', '14 may 1990, 36 años'],
      ['Estado civil', 'Casado(a)'],
      ['Profesión', 'Contadora'],
      ['Lengua', 'Español'],
      ['Religión', 'Católica'],
      ['Domicilio', 'Av. Juárez 120, Col. Centro'],
      ['Última visita', 'Primera visita'],
    ])
  })

  it('opens the file from the dialog', async () => {
    mockClientsApi((url) =>
      pathOf(url) === '/api/clients/2' ? { status: 200, body: clientDocument(clients[1] as ClientFixture) } : undefined,
    )
    const user = userEvent.setup()
    const { router } = renderApp('/clientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))
    await user.click(await screen.findByRole('link', { name: 'Abrir expediente' }))

    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/clientes/2')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('leaves out the allergy and the file for people who cannot see the clinical records', async () => {
    mockApi((url) => {
      if (pathOf(url) === '/api/me')
        return { status: 200, body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view'] }) }
      if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument(clients) }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/clientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))

    const dialog = await screen.findByRole('dialog', { name: 'Datos personales' })
    expect(within(dialog).queryByText(/Alergia/)).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('link', { name: 'Abrir expediente' })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Editar datos' })).not.toBeInTheDocument()
  })

  it('corrects the personal data and shows them corrected', async () => {
    const lucia = clients[1] as ClientFixture
    const corrected = { ...lucia, address: 'Calle Hidalgo 45, Col. Roma' }
    const fetchMock = mockClientsApi((url, init) =>
      pathOf(url) === '/api/clients/2' && init?.method === 'PATCH'
        ? { status: 200, body: clientDocument(corrected) }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/clientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))

    const dialog = await screen.findByRole('dialog', { name: 'Editar datos personales' })
    expect(within(dialog).getByText('Los cambios también se ven en su expediente y en sus citas.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nombre completo')).toHaveValue('Lucía Fernández Ortiz')
    expect(within(dialog).getByLabelText('Teléfono')).toHaveValue('55 1234 5678')
    const address = within(dialog).getByLabelText('Domicilio')
    await user.clear(address)
    await user.type(address, 'Calle Hidalgo 45, Col. Roma')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('Datos actualizados')).toBeInTheDocument()
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(String(patch?.[0])).toBe('/api/clients/2')
    expect(sentDocument(patch?.[1])).toEqual({
      data: {
        type: 'clients',
        id: '2',
        attributes: {
          name: 'Lucía Fernández Ortiz',
          birth_date: '1990-05-14',
          marital_status: 'married',
          occupation: 'Contadora',
          language: 'Español',
          religion: 'Católica',
          address: 'Calle Hidalgo 45, Col. Roma',
          allergies: 'Penicilina',
          phone: '5512345678',
          email: 'lucia@example.com',
        },
      },
    })
    const readBack = await screen.findByRole('dialog', { name: 'Datos personales' })
    expect(within(readBack).getByText('Calle Hidalgo 45, Col. Roma')).toBeInTheDocument()
  })

  it('shows the message of each field the server rejects, and cancels back to the data', async () => {
    mockClientsApi((url, init) =>
      pathOf(url) === '/api/clients/2' && init?.method === 'PATCH'
        ? { status: 422, body: validationErrorDocument({ phone: 'El teléfono debe tener 10 dígitos.' }) }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/clientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar datos personales' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))

    expect(await within(dialog).findByText('El teléfono debe tener 10 dígitos.')).toBeInTheDocument()
    expect(screen.queryByText('Datos actualizados')).not.toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Datos personales' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Editar datos' })).toBeInTheDocument()
  })

  it('keeps the form and says so when the changes could not be saved', async () => {
    mockClientsApi((url, init) =>
      pathOf(url) === '/api/clients/2' && init?.method === 'PATCH' ? { status: 500, body: {} } : undefined,
    )
    const user = userEvent.setup()
    renderApp('/clientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar datos personales' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))

    expect(await within(dialog).findByText('No pudimos guardar los cambios. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nombre completo')).toHaveValue('Lucía Fernández Ortiz')
  })
})
