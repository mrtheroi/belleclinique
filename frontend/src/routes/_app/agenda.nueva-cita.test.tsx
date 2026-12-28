import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  type AppointmentFixture,
  type ClientFixture,
  type ServiceFixture,
  type SpecialistFixture,
  appointmentsDocument,
  clientFixture,
  clientsDocument,
  meDocument,
  sentDocument,
  servicesDocument,
  specialistsDocument,
  validationErrorDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const paola: SpecialistFixture = { id: 7, name: 'Paola Ríos', areas: ['facial', 'injectable'], room: 'Cabina 1' }
const lucia: SpecialistFixture = { id: 9, name: 'Lucía Medina', areas: ['body'], room: 'Cabina 2' }
const ana = clientFixture({ id: 12, name: 'Ana López', phone: '5512345678', specialist: { id: '7', name: paola.name } })
const sofia = clientFixture({ id: 14, name: 'Sofía Ruiz', phone: '5587654321' })
const services: ServiceFixture[] = [
  { id: 2, name: 'Limpieza facial', area: 'facial', duration_minutes: 60, price: 950, is_active: true },
  { id: 3, name: 'Relleno de labios', area: 'injectable', duration_minutes: 45, price: 5800, is_active: false },
  { id: 4, name: 'Drenaje linfático', area: 'body', duration_minutes: 60, price: 900, is_active: true },
]

function booked(overrides: Partial<AppointmentFixture> = {}): AppointmentFixture {
  return {
    id: 30,
    date: '2026-12-22',
    starts_at: '15:00',
    ends_at: '16:00',
    duration_minutes: 60,
    price: 950,
    status: 'pending',
    client_id: ana.id,
    client_name: ana.name,
    service_id: 2,
    service_name: 'Limpieza facial',
    area: 'facial',
    specialist_id: paola.id,
    specialist_name: paola.name,
    room: paola.room,
    ...overrides,
  }
}

function mockBooking({
  user = me,
  specialists = [paola, lucia],
  patients = [ana, sofia],
  book = () => ({ status: 201, body: { data: {} } }),
  appointments = [],
}: {
  user?: Parameters<typeof meDocument>[0]
  specialists?: SpecialistFixture[]
  patients?: ClientFixture[]
  book?: () => { status: number; body?: unknown }
  appointments?: AppointmentFixture[]
} = {}) {
  const agenda: AppointmentFixture[] = [...appointments]
  return mockApi((url, init) => {
    if (url.startsWith('/api/me')) return { status: 200, body: meDocument(user) }
    if (url === '/api/specialists') return { status: 200, body: specialistsDocument(specialists) }
    if (url === '/api/services') return { status: 200, body: servicesDocument(services) }
    if (url.startsWith('/api/clients?')) {
      const search = (new URL(url, 'http://localhost').searchParams.get('filter[search]') ?? '').toLowerCase()
      const found = patients.filter(
        (patient) => patient.name.toLowerCase().includes(search) || patient.phone.startsWith(search),
      )
      return { status: 200, body: clientsDocument(found) }
    }
    if (url === '/api/appointments' && init?.method === 'POST') {
      const response = book()
      if (response.status === 201) agenda.push(booked())
      return response
    }
    if (url.startsWith('/api/appointments?date=')) {
      const date = new URL(url, 'http://localhost').searchParams.get('date')
      return { status: 200, body: appointmentsDocument(agenda.filter((item) => item.date === date)) }
    }
    return undefined
  })
}

async function openNewAppointment(user: ReturnType<typeof userEvent.setup>) {
  // The first render of the file loads the agenda and its calendar, which is slow under the whole suite.
  await user.click(await screen.findByRole('button', { name: 'Nueva cita' }, { timeout: 6000 }))
  return screen.findByRole('dialog', { name: 'Nueva cita' })
}

async function choosePatient(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
  search: string,
  name: string,
) {
  const field = within(dialog).getByRole('searchbox', { name: 'Paciente' })
  await user.clear(field)
  await user.type(field, search)
  await user.click(await within(dialog).findByRole('button', { name: new RegExp(`^${name}`) }))
}

async function chooseService(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, name: string) {
  await user.click(within(dialog).getByRole('combobox', { name: 'Servicio' }))
  await user.click(await screen.findByRole('option', { name }))
}

describe('new appointment', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // Tuesday 22 December 2026, 12:20 at the clinic.
    vi.setSystemTime(new Date('2026-12-22T18:20:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('books a patient found by name with the specialist in her charge, as in the design', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBooking()
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    expect(within(dialog).getByText('La duración y el precio salen del servicio.')).toBeInTheDocument()
    await choosePatient(user, dialog, 'ana', 'Ana López')
    await chooseService(user, dialog, 'Limpieza facial, 60 min')
    expect(within(dialog).getByLabelText('Fecha')).toHaveValue('2026-12-22')
    expect(within(dialog).getByRole('combobox', { name: 'Hora' })).toHaveTextContent('15:00')
    await user.click(within(dialog).getByRole('button', { name: 'Agendar cita' }))

    expect(await screen.findByText('Cita agendada para Ana López a las 15:00 con Paola Ríos')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Nueva cita' })).not.toBeInTheDocument()
    const post = fetchMock.mock.calls.find(([input, init]) => input === '/api/appointments' && init?.method === 'POST')
    expect(sentDocument(post?.[1])).toEqual({
      data: {
        type: 'appointments',
        attributes: { client_id: '12', service_id: '2', specialist_id: '7', date: '2026-12-22', time: '15:00' },
      },
    })
    expect(await screen.findByRole('button', { name: /^15:00, Ana López/ })).toBeInTheDocument()
  }, 10_000)

  it('offers today only the hours that have not passed yet', async () => {
    // 12:15 at the clinic: that quarter can still be booked.
    vi.setSystemTime(new Date('2026-12-22T18:15:00Z'))
    const user = userEvent.setup()
    mockBooking()
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await user.click(within(dialog).getByRole('combobox', { name: 'Hora' }))
    let hours = (await screen.findAllByRole('option')).map((option) => option.textContent)
    expect(hours[0]).toBe('12:15')
    expect(hours.at(-1)).toBe('17:45')
    await user.keyboard('{Escape}')

    await user.clear(within(dialog).getByLabelText('Fecha'))
    await user.type(within(dialog).getByLabelText('Fecha'), '2026-12-23')
    await user.click(within(dialog).getByRole('combobox', { name: 'Hora' }))
    hours = (await screen.findAllByRole('option')).map((option) => option.textContent)
    expect(hours[0]).toBe('09:00')
  }, 10_000)
  it('shows what the server refuses next to each field and keeps the dialog open', async () => {
    const user = userEvent.setup()
    mockBooking({
      book: () => ({
        status: 422,
        body: validationErrorDocument({
          client_id: 'Elige un paciente.',
          service_id: 'Elige un servicio.',
          date: 'La clínica no abre los domingos.',
          time: 'Paola Ríos ya atiende a Sofía Ruiz a las 15:00. Elige otra hora.',
        }),
      }),
    })
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await user.click(within(dialog).getByRole('button', { name: 'Agendar cita' }))

    expect(await within(dialog).findByText('Elige un paciente.')).toBeInTheDocument()
    expect(within(dialog).getByText('Elige un servicio.')).toBeInTheDocument()
    expect(within(dialog).getByText('La clínica no abre los domingos.')).toBeInTheDocument()
    expect(
      within(dialog).getByText('Paola Ríos ya atiende a Sofía Ruiz a las 15:00. Elige otra hora.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Nueva cita' })).toBeInTheDocument()
  })

  it('books with the only specialist of the area a patient with nobody in charge', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBooking()
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await choosePatient(user, dialog, 'sofía', 'Sofía Ruiz')
    await chooseService(user, dialog, 'Limpieza facial, 60 min')
    expect(within(dialog).queryByRole('radiogroup', { name: 'Especialista' })).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Agendar cita' }))

    await screen.findByText('Cita agendada para Sofía Ruiz a las 15:00 con Paola Ríos')
    const post = fetchMock.mock.calls.find(([input, init]) => input === '/api/appointments' && init?.method === 'POST')
    expect(sentDocument(post?.[1])).toMatchObject({ data: { attributes: { client_id: '14', specialist_id: '7' } } })
  })

  it('lets her choose among the specialists of the area when the patient has nobody in charge there', async () => {
    const user = userEvent.setup()
    const mariana: SpecialistFixture = { id: 11, name: 'Mariana Ortega', areas: ['facial'], room: 'Cabina 3' }
    const fetchMock = mockBooking({ specialists: [paola, lucia, mariana] })
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await choosePatient(user, dialog, '5587', 'Sofía Ruiz')
    await chooseService(user, dialog, 'Limpieza facial, 60 min')
    const choice = within(dialog).getByRole('radiogroup', { name: 'Especialista' })
    expect(
      within(choice)
        .getAllByRole('radio')
        .map((radio) => radio.getAttribute('aria-checked')),
    ).toEqual(['false', 'false'])
    await user.click(within(choice).getByRole('radio', { name: 'Mariana Ortega' }))
    await user.click(within(dialog).getByRole('button', { name: 'Agendar cita' }))

    await screen.findByText('Cita agendada para Sofía Ruiz a las 15:00 con Mariana Ortega')
    const post = fetchMock.mock.calls.find(([input, init]) => input === '/api/appointments' && init?.method === 'POST')
    expect(sentDocument(post?.[1])).toMatchObject({ data: { attributes: { client_id: '14', specialist_id: '11' } } })
  })

  it('starts with the specialist in charge among several of the area', async () => {
    const user = userEvent.setup()
    const mariana: SpecialistFixture = { id: 11, name: 'Mariana Ortega', areas: ['facial'], room: 'Cabina 3' }
    mockBooking({ specialists: [mariana, paola] })
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await choosePatient(user, dialog, 'ana', 'Ana López')
    await chooseService(user, dialog, 'Limpieza facial, 60 min')

    expect(within(dialog).getByRole('radio', { name: 'Paola Ríos' })).toBeChecked()
  })

  it('goes back to the specialist in charge when she changes the patient', async () => {
    const user = userEvent.setup()
    const mariana: SpecialistFixture = { id: 11, name: 'Mariana Ortega', areas: ['facial'], room: 'Cabina 3' }
    mockBooking({ specialists: [mariana, paola] })
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await choosePatient(user, dialog, 'sofía', 'Sofía Ruiz')
    await chooseService(user, dialog, 'Limpieza facial, 60 min')
    await user.click(within(dialog).getByRole('radio', { name: 'Mariana Ortega' }))
    await user.click(within(dialog).getByRole('button', { name: 'Cambiar' }))
    await choosePatient(user, dialog, 'ana', 'Ana López')

    expect(within(dialog).getByRole('radio', { name: 'Paola Ríos' })).toBeChecked()
  })

  it('says which specialist is free at that time and until when the others are busy', async () => {
    const user = userEvent.setup()
    const mariana: SpecialistFixture = { id: 11, name: 'Mariana Ortega', areas: ['facial'], room: 'Cabina 3' }
    mockBooking({
      specialists: [mariana, paola],
      appointments: [
        booked({ id: 40, starts_at: '14:30', ends_at: '16:00', specialist_id: 11, specialist_name: mariana.name }),
        booked({ id: 43, starts_at: '15:15', ends_at: '15:45', specialist_id: 11, specialist_name: mariana.name }),
        // Starts right when the new one would end, so it is not in the way.
        booked({ id: 44, starts_at: '16:00', ends_at: '17:00', specialist_id: 11, specialist_name: mariana.name }),
        booked({ id: 41, starts_at: '15:00', ends_at: '16:00', status: 'no_show' }),
        booked({ id: 42, date: '2026-12-23', starts_at: '17:00', ends_at: '18:00' }),
      ],
    })
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await choosePatient(user, dialog, 'ana', 'Ana López')
    await chooseService(user, dialog, 'Limpieza facial, 60 min')

    expect(within(dialog).getByRole('radio', { name: 'Mariana Ortega' })).toHaveAccessibleDescription(
      'Ocupada hasta 16:00',
    )
    expect(within(dialog).getByRole('radio', { name: 'Paola Ríos' })).toHaveAccessibleDescription(
      'Libre, a cargo del paciente',
    )
    await user.click(within(dialog).getByRole('combobox', { name: 'Hora' }))
    await user.click(await screen.findByRole('option', { name: '17:00' }))
    expect(within(dialog).getByRole('radio', { name: 'Mariana Ortega' })).toHaveAccessibleDescription('Libre')
    await user.clear(within(dialog).getByLabelText('Fecha'))
    await user.type(within(dialog).getByLabelText('Fecha'), '2026-12-23')
    await user.click(within(dialog).getByRole('combobox', { name: 'Hora' }))
    await user.click(await screen.findByRole('option', { name: '17:00' }))
    expect(
      await within(dialog).findByRole('radio', {
        name: 'Paola Ríos',
        description: 'Ocupada hasta 18:00, a cargo del paciente',
      }),
    ).toBeInTheDocument()
  })

  it("tells a specialist only her own availability, since she does not see the others' agendas", async () => {
    const user = userEvent.setup()
    const mariana: SpecialistFixture = { id: 11, name: 'Mariana Ortega', areas: ['facial'], room: 'Cabina 3' }
    // The server answers a specialist with her own appointments only; Mariana's 15:00 is not among them.
    mockBooking({
      user: {
        id: paola.id,
        name: paola.name,
        email: 'paola@belleclinique.test',
        role: 'Especialista' as const,
        permissions: ['appointments.view', 'appointments.create', 'clients.view', 'services.view'],
      },
      specialists: [mariana, paola],
    })
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await choosePatient(user, dialog, 'ana', 'Ana López')
    await chooseService(user, dialog, 'Limpieza facial, 60 min')

    expect(
      await within(dialog).findByRole('radio', { name: 'Paola Ríos', description: 'Libre, a cargo del paciente' }),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('radio', { name: 'Mariana Ortega' })).not.toHaveAccessibleDescription(/Libre/)
  })

  it('sums up who attends, where and the price, and says who may see the file when it is not the one in charge', async () => {
    const user = userEvent.setup()
    const mariana: SpecialistFixture = { id: 11, name: 'Mariana Ortega', areas: ['facial'], room: 'Cabina 3' }
    mockBooking({ specialists: [mariana, paola] })
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await choosePatient(user, dialog, 'ana', 'Ana López')
    await chooseService(user, dialog, 'Limpieza facial, 60 min')
    const summary = within(dialog).getByRole('group', { name: 'Resumen' })
    expect(summary).toHaveTextContent('Paola Ríos, Cabina 1')
    expect(summary).toHaveTextContent('$950')
    expect(summary).not.toHaveTextContent('especialista a cargo')

    await user.click(within(dialog).getByRole('radio', { name: 'Mariana Ortega' }))
    expect(summary).toHaveTextContent('Mariana Ortega, Cabina 3')
    expect(summary).toHaveTextContent(
      'Paola Ríos es su especialista a cargo. Mariana Ortega podrá ver su expediente el día de la cita, hasta que termine.',
    )

    await user.click(within(dialog).getByRole('button', { name: 'Cambiar' }))
    await choosePatient(user, dialog, 'sofía', 'Sofía Ruiz')
    await user.click(within(dialog).getByRole('radio', { name: 'Mariana Ortega' }))
    expect(within(dialog).getByRole('group', { name: 'Resumen' })).not.toHaveTextContent('especialista a cargo')
  })

  it('books from a free hour of the side panel at that time', async () => {
    const user = userEvent.setup()
    mockBooking({ specialists: [paola] })
    renderApp('/agenda')

    const freeHours = await screen.findByRole('region', { name: 'Horas libres' }, { timeout: 6000 })
    await user.click(within(freeHours).getByRole('button', { name: 'Agendar a las 12:30' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nueva cita' })

    expect(within(dialog).getByLabelText('Fecha')).toHaveValue('2026-12-22')
    expect(within(dialog).getByRole('combobox', { name: 'Hora' })).toHaveTextContent('12:30')
  }, 10_000)

  it('books a free hour that starts off the quarter at the next quarter', async () => {
    const user = userEvent.setup()
    mockBooking({
      specialists: [paola],
      appointments: [booked({ date: '2026-12-23', starts_at: '09:00', ends_at: '09:20', duration_minutes: 20 })],
    })
    renderApp('/agenda')

    await user.click(await screen.findByRole('button', { name: 'Día siguiente' }, { timeout: 6000 }))
    const freeHours = await screen.findByRole('region', { name: 'Horas libres' })
    expect(await within(freeHours).findByText('09:20 a 18:00')).toBeInTheDocument()
    await user.click(within(freeHours).getByRole('button', { name: 'Agendar a las 09:30' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nueva cita' })

    expect(within(dialog).getByLabelText('Fecha')).toHaveValue('2026-12-23')
    expect(within(dialog).getByRole('combobox', { name: 'Hora' })).toHaveTextContent('09:30')
  }, 10_000)

  it('lists the free hours without booking them to whoever may not book', async () => {
    mockBooking({
      user: { ...me, role: 'Asistente' as const, permissions: ['appointments.view'] },
      specialists: [paola],
    })
    renderApp('/agenda')

    const freeHours = await screen.findByRole('region', { name: 'Horas libres' }, { timeout: 6000 })
    expect(within(freeHours).getByText('12:30 a 18:00')).toBeInTheDocument()
    expect(within(freeHours).queryByRole('button')).not.toBeInTheDocument()
  }, 10_000)

  it('warns when nobody attends the area of the service and does not book', async () => {
    const user = userEvent.setup()
    mockBooking({ specialists: [paola] })
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await chooseService(user, dialog, 'Drenaje linfático, 60 min')

    expect(
      within(dialog).getByText(
        'Ninguna especialista atiende corporales. Administración puede asignar esa área en Usuarios.',
      ),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Agendar cita' })).toBeDisabled()
  })

  it('offers only the services that are offered, and says when no patient matches', async () => {
    const user = userEvent.setup()
    mockBooking()
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await user.click(within(dialog).getByRole('combobox', { name: 'Servicio' }))
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      'Limpieza facial, 60 min',
      'Drenaje linfático, 60 min',
    ])
    await user.keyboard('{Escape}')
    await user.type(within(dialog).getByRole('searchbox', { name: 'Paciente' }), 'Marta')

    expect(
      await within(dialog).findByText('Nadie coincide con “Marta”. Revisa el nombre o prueba con el teléfono.'),
    ).toBeInTheDocument()
  })

  it('books on another day and moves the agenda there', async () => {
    const user = userEvent.setup()
    mockBooking({ book: () => ({ status: 201, body: { data: {} } }) })
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await choosePatient(user, dialog, 'ana', 'Ana López')
    await chooseService(user, dialog, 'Limpieza facial, 60 min')
    await user.clear(within(dialog).getByLabelText('Fecha'))
    await user.type(within(dialog).getByLabelText('Fecha'), '2026-12-29')
    await user.click(within(dialog).getByRole('button', { name: 'Agendar cita' }))

    expect(await screen.findByRole('heading', { name: 'Martes 29 de diciembre' })).toBeInTheDocument()
  })

  it('starts a booking on today when the agenda is on a past day', async () => {
    const user = userEvent.setup()
    mockBooking()
    renderApp('/agenda')
    await screen.findByRole('heading', { name: 'Martes 22 de diciembre' })

    await user.click(screen.getByRole('button', { name: 'Día anterior' }))
    const dialog = await openNewAppointment(user)

    expect(within(dialog).getByLabelText('Fecha')).toHaveValue('2026-12-22')
  })

  it('offers «Nueva cita» only to whoever may book and see the patients and services', async () => {
    const assistant = (permissions: string[]) => ({ ...me, role: 'Asistente' as const, permissions })
    for (const permissions of [
      ['appointments.view', 'clients.view', 'services.view'],
      ['appointments.view', 'appointments.create', 'services.view'],
      ['appointments.view', 'appointments.create', 'clients.view'],
    ]) {
      mockBooking({ user: assistant(permissions) })
      renderApp('/agenda')
      await screen.findByRole('heading', { name: 'Martes 22 de diciembre' })
      expect(screen.queryByRole('button', { name: 'Nueva cita' })).not.toBeInTheDocument()
      cleanup()
    }

    mockBooking({ user: assistant(['appointments.view', 'appointments.create', 'clients.view', 'services.view']) })
    renderApp('/agenda')
    expect(await screen.findByRole('button', { name: 'Nueva cita' })).toBeInTheDocument()
  })

  it('says booking is unavailable when the services did not load, and tries again', async () => {
    const user = userEvent.setup()
    let servicesUp = false
    mockApi((url) => {
      if (url.startsWith('/api/me')) return { status: 200, body: meDocument(me) }
      if (url === '/api/specialists') return { status: 200, body: specialistsDocument([paola]) }
      if (url === '/api/services')
        return servicesUp ? { status: 200, body: servicesDocument(services) } : { status: 500 }
      if (url.startsWith('/api/appointments?date=')) return { status: 200, body: appointmentsDocument([]) }
      return undefined
    })
    renderApp('/agenda')
    await screen.findByText('Sin citas agendadas')

    servicesUp = true
    await user.click(await screen.findByRole('button', { name: 'Nueva cita' }))

    expect(
      await screen.findByText('No pudimos conectar con el sistema. Inténtalo de nuevo en unos minutos.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Nueva cita' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Nueva cita' }))
    expect(await screen.findByRole('dialog', { name: 'Nueva cita' })).toBeInTheDocument()
  })

  it('says when the patient search failed and searches again', async () => {
    const user = userEvent.setup()
    let clientsUp = false
    mockApi((url) => {
      if (url.startsWith('/api/me')) return { status: 200, body: meDocument(me) }
      if (url === '/api/specialists') return { status: 200, body: specialistsDocument([paola]) }
      if (url === '/api/services') return { status: 200, body: servicesDocument(services) }
      if (url.startsWith('/api/clients?'))
        return clientsUp ? { status: 200, body: clientsDocument([ana]) } : { status: 500 }
      if (url.startsWith('/api/appointments?date=')) return { status: 200, body: appointmentsDocument([]) }
      return undefined
    })
    renderApp('/agenda')

    const dialog = await openNewAppointment(user)
    await user.type(within(dialog).getByRole('searchbox', { name: 'Paciente' }), 'ana')
    expect(
      await within(dialog).findByText(
        'No pudimos conectar con el sistema. Inténtalo de nuevo en unos minutos.',
        undefined,
        {
          timeout: 8000,
        },
      ),
    ).toBeInTheDocument()
    clientsUp = true
    await user.click(within(dialog).getByRole('button', { name: 'Reintentar' }))

    expect(await within(dialog).findByRole('button', { name: /^Ana López/ })).toBeInTheDocument()
  }, 15_000)
})
