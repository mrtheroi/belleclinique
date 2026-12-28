import { screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import {
  type AppointmentFixture,
  appointmentsDocument,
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
    has_allergies: true,
    allergies: 'Penicilina',
    specialist: { id: '7', name: 'Dra. Mariana Ortega' },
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
    if (/^\/api\/clients\/\d+\/clinical-history$/.test(pathOf(url))) return { status: 200, body: { data: null } }
    if (pathOf(url) === '/api/clients' && (init?.method ?? 'GET') === 'GET')
      return { status: 200, body: clientsDocument(clients) }
    if (pathOf(url) === '/api/appointments') return { status: 200, body: appointmentsDocument([]) }
    return undefined
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('clients screen', () => {
  it('lists the clients with the columns of the design', async () => {
    const fetchMock = mockClientsApi()
    renderApp('/pacientes')

    expect(await screen.findByRole('heading', { name: 'Pacientes' })).toBeInTheDocument()
    expect(await screen.findByText('2 pacientes registrados')).toBeInTheDocument()
    const table = screen.getByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Paciente', 'Teléfono', 'Alergias', 'A cargo', 'Cita de hoy', 'Última visita', 'Visitas'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(
      rows.map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      ),
    ).toEqual([
      ['ALAna Lópezana@example.com', '33 9876 5432', 'Ninguna', 'Sin asignar', 'Sin cita', 'Primera visita', '0'],
      [
        'LFLucía Fernández Ortizlucia@example.com',
        '55 1234 5678',
        'Penicilina',
        'Dra. Mariana Ortega',
        'Sin cita',
        'Primera visita',
        '0',
      ],
    ])
    const listCall = fetchMock.mock.calls.map(([input]) => String(input)).find((url) => pathOf(url) === '/api/clients')
    expect(Object.fromEntries(new URL(listCall ?? '', 'http://localhost').searchParams)).toEqual({
      'page[number]': '1',
      'page[size]': '25',
    })
  })

  it('shows how many times each patient was attended and when was the latest', async () => {
    mockClientsApi((url) =>
      pathOf(url) === '/api/clients'
        ? {
            status: 200,
            body: clientsDocument([
              clientFixture({ id: 1, name: 'Ana López', visits_count: 4, last_visit_on: '2026-12-22' }),
              clientFixture({ id: 2, name: 'Berta Ruiz', visits_count: 1, last_visit_on: '2026-11-03' }),
            ]),
          }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/pacientes')

    const ana = (await screen.findByRole('button', { name: /Ana López/ })).closest('tr')!
    expect(
      within(ana)
        .getAllByRole('cell')
        .slice(-2)
        .map((cell) => cell.textContent),
    ).toEqual(['22 dic 2026', '4'])

    await user.click(screen.getByRole('button', { name: /Ana López/ }))
    expect(within(await screen.findByRole('dialog')).getByText('4 visitas')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: /Berta Ruiz/ }))
    expect(within(await screen.findByRole('dialog')).getByText('1 visita')).toBeInTheDocument()
  })

  it('shows the appointment of today still to come, or the first one when all are over', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // Tuesday 22 December 2026, 12:20 at the clinic.
    vi.setSystemTime(new Date('2026-12-22T18:20:00Z'))
    const today = (overrides: Partial<AppointmentFixture>): AppointmentFixture => ({
      id: 30,
      date: '2026-12-22',
      starts_at: '09:30',
      ends_at: '10:30',
      duration_minutes: 60,
      price: 950,
      status: 'finished',
      client_id: 1,
      client_name: 'Ana López',
      service_id: 2,
      service_name: 'Limpieza facial',
      area: 'facial',
      specialist_id: 7,
      specialist_name: 'Paola Ríos',
      room: 'Cabina 1',
      ...overrides,
    })
    const fetchMock = mockClientsApi((url) =>
      pathOf(url) === '/api/appointments'
        ? {
            status: 200,
            body: appointmentsDocument([
              today({}),
              today({ id: 31, starts_at: '15:00', ends_at: '16:00', status: 'confirmed' }),
              today({ id: 32, client_id: 2, starts_at: '11:00', ends_at: '12:00', status: 'no_show' }),
              today({ id: 33, client_id: 2, status: 'finished' }),
            ]),
          }
        : undefined,
    )
    renderApp('/pacientes')

    const table = await screen.findByRole('table')
    const rows = within(table).getAllByRole('row').slice(1)
    await waitFor(() => expect(within(rows[0]!).getAllByRole('cell')[4]).toHaveTextContent('15:00Confirmada'))
    expect(within(rows[1]!).getAllByRole('cell')[4]).toHaveTextContent('09:30Terminada')
    const dayCall = fetchMock.mock.calls
      .map(([input]) => String(input))
      .find((url) => pathOf(url) === '/api/appointments')
    expect(new URL(dayCall ?? '', 'http://localhost').searchParams.get('date')).toBe('2026-12-22')
    vi.useRealTimers()
  })

  it("leaves today's appointment out for people who cannot see the agenda", async () => {
    const fetchMock = mockClientsApi((url) =>
      pathOf(url) === '/api/me'
        ? { status: 200, body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view'] }) }
        : undefined,
    )
    renderApp('/pacientes')

    const table = await screen.findByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Paciente', 'Teléfono', 'A cargo', 'Última visita', 'Visitas'])
    expect(fetchMock.mock.calls.some(([input]) => pathOf(String(input)) === '/api/appointments')).toBe(false)
  })

  it('says when nobody asked about allergies yet, and when there is no email', async () => {
    mockClientsApi((url) =>
      pathOf(url) === '/api/clients'
        ? {
            status: 200,
            body: clientsDocument([clientFixture({ id: 5, name: 'Jorge Peña', email: null, has_allergies: null })]),
          }
        : undefined,
    )
    renderApp('/pacientes')

    const row = (await screen.findAllByRole('row'))[1] as HTMLElement
    expect(within(row).getByText('Sin preguntar')).toBeInTheDocument()
    expect(within(row).getByText('Sin correo')).toBeInTheDocument()
  })

  it('shows the allergies only to people whose role can see the clinical records', async () => {
    mockApi((url) => {
      if (pathOf(url) === '/api/me')
        return { status: 200, body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view'] }) }
      if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument(clients) }
      return undefined
    })
    renderApp('/pacientes')

    const table = await screen.findByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Paciente', 'Teléfono', 'A cargo', 'Última visita', 'Visitas'])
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
    renderApp('/pacientes')

    const search = await screen.findByRole('searchbox', { name: 'Buscar por nombre o teléfono' })
    await user.type(search, 'lucia')
    await waitFor(() => expect(screen.queryByText('Ana López')).not.toBeInTheDocument())
    expect(screen.getByText('Lucía Fernández Ortiz')).toBeInTheDocument()
    expect(screen.getByText('2 pacientes registrados')).toBeInTheDocument()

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
    renderApp('/pacientes')

    expect(await screen.findByText('1 paciente registrado')).toBeInTheDocument()
  })

  it('registers a new client with the personal data of the clinical history', async () => {
    const created = clientFixture({ id: 3, name: 'Mariana Ruiz Soto', phone: '5598765432' })
    const fetchMock = mockClientsApi((url, init) =>
      pathOf(url) === '/api/clients' && init?.method === 'POST'
        ? { status: 201, body: clientDocument(created) }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo paciente' })
    const form = within(dialog)
    expect(
      form.getByText('Nombre, sexo y teléfono son obligatorios. Lo demás se puede completar en su visita.'),
    ).toBeInTheDocument()
    await user.type(form.getByLabelText('Nombre completo'), 'Mariana Ruiz Soto')
    await user.click(form.getByRole('radio', { name: 'Mujer' }))
    await user.type(form.getByLabelText('Teléfono'), '55 9876 5432')
    await user.type(form.getByLabelText('Correo'), 'mariana@example.com')
    await user.type(form.getByLabelText('Fecha de nacimiento'), '1988-03-02')
    expect(form.getByText(/^Fecha de nacimiento \(\d+ años\)$/)).toBeInTheDocument()
    await user.click(form.getByRole('combobox', { name: 'Estado civil' }))
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      'Soltera',
      'Casada',
      'Otro',
    ])
    await user.click(screen.getByRole('option', { name: 'Soltera' }))
    await user.type(form.getByLabelText('Profesión'), 'Arquitecta')
    await user.type(form.getByLabelText('Lengua'), 'Español')
    await user.type(form.getByLabelText('Religión'), 'Ninguna')
    await user.type(form.getByLabelText('Domicilio'), 'Calle Roble 8, Col. Jardines')
    const allergyQuestion = form.getByRole('radiogroup', { name: '¿Tiene alguna alergia?' })
    await user.click(within(allergyQuestion).getByRole('radio', { name: 'Sí' }))
    await user.type(form.getByLabelText('A qué'), 'Penicilina')
    await user.click(form.getByRole('button', { name: 'Guardar paciente' }))

    expect(await screen.findByText('Mariana Ruiz Soto se agregó a pacientes')).toBeInTheDocument()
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
            sex: 'female',
            phone: '5598765432',
            email: 'mariana@example.com',
            birth_date: '1988-03-02',
            marital_status: 'single',
            occupation: 'Arquitecta',
            language: 'Español',
            religion: 'Ninguna',
            address: 'Calle Roble 8, Col. Jardines',
            has_allergies: true,
            allergies: 'Penicilina',
          },
        },
      },
    ])
  })

  it('agrees the marital status with the sex', async () => {
    mockClientsApi()
    const user = userEvent.setup()
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    const form = within(await screen.findByRole('dialog', { name: 'Nuevo paciente' }))
    const options = async () => {
      await user.click(form.getByRole('combobox', { name: 'Estado civil' }))
      const labels = (await screen.findAllByRole('option')).map((option) => option.textContent)
      await user.keyboard('{Escape}')
      return labels
    }

    expect(await options()).toEqual(['Soltero(a)', 'Casado(a)', 'Otro'])
    await user.click(form.getByRole('radio', { name: 'Hombre' }))
    expect(await options()).toEqual(['Soltero', 'Casado', 'Otro'])
  })

  it('registers a client with only the name, the sex and the phone', async () => {
    const fetchMock = mockClientsApi((url, init) =>
      pathOf(url) === '/api/clients' && init?.method === 'POST'
        ? { status: 201, body: clientDocument(clientFixture({ id: 3, name: 'Jorge Peña' })) }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    const form = within(await screen.findByRole('dialog', { name: 'Nuevo paciente' }))
    await user.type(form.getByLabelText('Nombre completo'), 'Jorge Peña')
    await user.click(form.getByRole('radio', { name: 'Hombre' }))
    await user.type(form.getByLabelText('Teléfono'), '5511112222')
    await user.click(form.getByRole('button', { name: 'Guardar paciente' }))

    expect(await screen.findByText('Jorge Peña se agregó a pacientes')).toBeInTheDocument()
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(sentDocument(post?.[1])).toEqual({
      data: {
        type: 'clients',
        attributes: {
          name: 'Jorge Peña',
          sex: 'male',
          phone: '5511112222',
          email: '',
          birth_date: '',
          marital_status: '',
          occupation: '',
          language: '',
          religion: '',
          address: '',
          has_allergies: null,
          allergies: '',
        },
      },
    })
  })

  it('leaves the allergy question out for people who cannot see the clinical records', async () => {
    const fetchMock = mockApi((url, init) => {
      if (pathOf(url) === '/api/me')
        return {
          status: 200,
          body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view', 'clients.create'] }),
        }
      if (pathOf(url) === '/api/clients' && init?.method === 'POST')
        return { status: 201, body: clientDocument(clientFixture({ id: 3, name: 'Jorge Peña' })) }
      if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument(clients) }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    const form = within(await screen.findByRole('dialog', { name: 'Nuevo paciente' }))
    expect(form.queryByRole('radiogroup', { name: '¿Tiene alguna alergia?' })).not.toBeInTheDocument()
    await user.type(form.getByLabelText('Nombre completo'), 'Jorge Peña')
    await user.click(form.getByRole('radio', { name: 'Hombre' }))
    await user.type(form.getByLabelText('Teléfono'), '5511112222')
    await user.click(form.getByRole('button', { name: 'Guardar paciente' }))

    await screen.findByText('Jorge Peña se agregó a pacientes')
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    const sent = sentDocument(post?.[1]) as { data: { attributes: Record<string, unknown> } }
    expect(sent.data.attributes).not.toHaveProperty('has_allergies')
    expect(sent.data.attributes).not.toHaveProperty('allergies')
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
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo paciente' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar paciente' }))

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
    renderApp('/pacientes')

    expect(await screen.findByText('2 pacientes registrados')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nuevo paciente' })).not.toBeInTheDocument()
  })

  it('says so inside the form when the client cannot be saved', async () => {
    mockClientsApi((url, init) =>
      pathOf(url) === '/api/clients' && init?.method === 'POST' ? { status: 500 } : undefined,
    )
    const user = userEvent.setup()
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo paciente' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar paciente' }))

    expect(await within(dialog).findByText('No pudimos guardar al paciente. Inténtalo de nuevo.')).toBeInTheDocument()
  })

  it.each<[string, (user: UserEvent, dialog: HTMLElement) => Promise<void>]>([
    ['Escape', (user) => user.keyboard('{Escape}')],
    ['the close icon', (user, dialog) => user.click(within(dialog).getByRole('button', { name: 'Close' }))],
    ['a click outside', (user) => user.click(document.querySelector('[data-slot="dialog-overlay"]')!)],
  ])('keeps the new client form open on %s until its save answers', async (_way, dismiss) => {
    let release: () => void = () => {}
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    const respond = mockClientsApi().getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (init?.method === 'POST') {
        await pending
        return new Response(JSON.stringify(clientDocument(clientFixture({ id: 3, name: 'Jorge Peña' }))), {
          status: 201,
        })
      }
      return respond(input, init)
    })
    const user = userEvent.setup({ pointerEventsCheck: 0 })
    renderApp('/pacientes')
    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo paciente' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar paciente' }))
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled()

    await dismiss(user, dialog)
    expect(screen.getByRole('dialog', { name: 'Nuevo paciente' })).toBeInTheDocument()

    release()
    expect(await screen.findByText('Jorge Peña se agregó a pacientes')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Nuevo paciente' })).not.toBeInTheDocument()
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
    renderApp('/pacientes')

    expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText('Zoe Vargas')).toBeInTheDocument()
    expect(screen.getByText('Página 2 de 2')).toBeInTheDocument()
    expect(screen.getByText('26 pacientes registrados')).toBeInTheDocument()
  })

  it('takes at most 10 digits in the phone and shows them as a phone number', async () => {
    mockClientsApi()
    const user = userEvent.setup()
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    const phone = within(await screen.findByRole('dialog', { name: 'Nuevo paciente' })).getByLabelText('Teléfono')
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
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))

    const dialog = await screen.findByRole('dialog', { name: 'Datos personales' })
    expect(within(dialog).getByText('Revísalos con el paciente en cada visita.')).toBeInTheDocument()
    expect(within(dialog).getByText('Lucía Fernández Ortiz')).toBeInTheDocument()
    expect(within(dialog).getByText('0 visitas')).toBeInTheDocument()
    expect(within(dialog).getByText('Alergia: Penicilina')).toBeInTheDocument()
    const rows = within(dialog)
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent])
    expect(rows).toEqual([
      ['Sexo', 'Mujer'],
      ['Teléfono', '55 1234 5678'],
      ['Correo', 'lucia@example.com'],
      ['Edad y nacimiento', '36 años, 14 may 1990'],
      ['Estado civil', 'Casada'],
      ['Profesión', 'Contadora'],
      ['Lengua', 'Español'],
      ['Religión', 'Católica'],
      ['Domicilio', 'Av. Juárez 120, Col. Centro'],
    ])
    expect(within(dialog).getByRole('button', { name: 'Editar datos' })).toBeInTheDocument()
    expect(await within(dialog).findByRole('link', { name: 'Capturar historia clínica' })).toHaveAttribute(
      'href',
      '/pacientes/2/historia',
    )
  })

  it('says «Sin registrar» for what is not filled in, and how the allergies stand', async () => {
    const jorge = clientFixture({
      id: 5,
      name: 'Jorge Peña',
      sex: null,
      email: null,
      birth_date: null,
      age: null,
      marital_status: null,
      occupation: null,
      language: null,
      religion: null,
      address: null,
      has_allergies: null,
    })
    mockClientsApi((url) =>
      pathOf(url) === '/api/clients'
        ? { status: 200, body: clientsDocument([jorge, clientFixture({ id: 6, name: 'Ana López' })]) }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: /Jorge Peña/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Datos personales' })
    expect(within(dialog).getByText('Falta preguntar por alergias')).toBeInTheDocument()
    expect(
      within(dialog)
        .getAllByRole('definition')
        .map((value) => value.textContent),
    ).toEqual([
      'Sin registrar',
      '55 1234 5678',
      'Sin registrar',
      'Sin registrar',
      'Sin registrar',
      'Sin registrar',
      'Sin registrar',
      'Sin registrar',
      'Sin registrar',
    ])
    await user.keyboard('{Escape}')

    await user.click(await screen.findByRole('button', { name: /Ana López/ }))
    expect(
      within(await screen.findByRole('dialog', { name: 'Datos personales' })).getByText('Sin alergias'),
    ).toBeInTheDocument()
  })

  it('opens the file from the dialog when the role cannot capture the clinical history', async () => {
    mockApi((url) => {
      if (pathOf(url) === '/api/me')
        return {
          status: 200,
          body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view', 'records.view'] }),
        }
      if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument(clients) }
      if (pathOf(url) === '/api/clients/2') return { status: 200, body: clientDocument(clients[1] as ClientFixture) }
      if (pathOf(url) === '/api/clients/2/notes') return { status: 200, body: { data: [] } }
      if (pathOf(url) === '/api/clients/2/clinical-history') return { status: 200, body: { data: null } }
      return undefined
    })
    const user = userEvent.setup()
    const { router } = renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Datos personales' })
    expect(within(dialog).queryByRole('link', { name: 'Capturar historia clínica' })).not.toBeInTheDocument()
    await user.click(await within(dialog).findByRole('link', { name: 'Abrir expediente' }))

    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/pacientes/2')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('leaves out the allergy and the file for people who cannot see the clinical records', async () => {
    const { has_allergies: _hasAllergies, allergies: _allergies, ...withoutAllergies } = clients[1] as ClientFixture
    mockApi((url) => {
      if (pathOf(url) === '/api/me')
        return { status: 200, body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view'] }) }
      if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument([withoutAllergies]) }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))

    const dialog = await screen.findByRole('dialog', { name: 'Datos personales' })
    expect(within(dialog).queryByText(/alergia/i)).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('link', { name: 'Abrir expediente' })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Editar datos' })).not.toBeInTheDocument()
  })

  it('lets someone who cannot see the clinical records correct the data without the allergy', async () => {
    const { has_allergies: _hasAllergies, allergies: _allergies, ...withoutAllergies } = clients[1] as ClientFixture
    const fetchMock = mockApi((url, init) => {
      if (pathOf(url) === '/api/me')
        return {
          status: 200,
          body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view', 'clients.update'] }),
        }
      if (pathOf(url) === '/api/clients/2' && init?.method === 'PATCH')
        return { status: 200, body: clientDocument(withoutAllergies) }
      if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument([withoutAllergies]) }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar datos personales' })
    expect(within(dialog).queryByRole('radiogroup', { name: '¿Tiene alguna alergia?' })).not.toBeInTheDocument()
    expect(within(dialog).queryByDisplayValue('Penicilina')).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))

    await screen.findByText('Datos actualizados')
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    const sent = sentDocument(patch?.[1]) as { data: { attributes: Record<string, unknown> } }
    expect(sent.data.attributes).not.toHaveProperty('has_allergies')
    expect(sent.data.attributes).not.toHaveProperty('allergies')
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
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))

    const dialog = await screen.findByRole('dialog', { name: 'Editar datos personales' })
    expect(within(dialog).getByText('Los cambios también se ven en su expediente y en sus citas.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nombre completo')).toHaveValue('Lucía Fernández Ortiz')
    expect(within(dialog).getByLabelText('Teléfono')).toHaveValue('55 1234 5678')
    expect(within(dialog).getByRole('radio', { name: 'Mujer' })).toBeChecked()
    expect(within(dialog).getByRole('combobox', { name: 'Estado civil' })).toHaveTextContent('Casada')
    expect(within(dialog).getByLabelText('A qué')).toHaveValue('Penicilina')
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
          sex: 'female',
          phone: '5512345678',
          email: 'lucia@example.com',
          birth_date: '1990-05-14',
          marital_status: 'married',
          occupation: 'Contadora',
          language: 'Español',
          religion: 'Católica',
          address: 'Calle Hidalgo 45, Col. Roma',
          has_allergies: true,
          allergies: 'Penicilina',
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
    renderApp('/pacientes')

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
    renderApp('/pacientes')

    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar datos personales' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))

    expect(await within(dialog).findByText('No pudimos guardar los cambios. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nombre completo')).toHaveValue('Lucía Fernández Ortiz')
  })

  it('keeps the edit open until its save answers, so it cannot land on another client', async () => {
    const lucia = clients[1] as ClientFixture
    let release: () => void = () => {}
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    const respond = mockClientsApi().getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (init?.method === 'PATCH') {
        await pending
        return new Response(JSON.stringify(clientDocument(lucia)), { status: 200 })
      }
      return respond(input, init)
    })
    const user = userEvent.setup()
    renderApp('/pacientes')
    await user.click(await screen.findByRole('button', { name: /Lucía Fernández Ortiz/ }))
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar datos personales' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))

    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled()
    // Nothing typed now would be saved: the fields wait for the answer too.
    expect(within(dialog).getByLabelText('Domicilio')).toBeDisabled()
    expect(within(dialog).getByRole('radio', { name: 'Mujer' })).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Editar datos personales' })).toBeInTheDocument()

    release()
    expect(await screen.findByText('Datos actualizados')).toBeInTheDocument()
  })
})
