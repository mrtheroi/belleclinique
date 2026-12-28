import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  type AppointmentFixture,
  type SpecialistFixture,
  appointmentsDocument,
  meDocument,
  sentDocument,
  servicesDocument,
  specialistsDocument,
  validationErrorDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const paola: SpecialistFixture = { id: 7, name: 'Paola Ríos', areas: ['facial', 'injectable'], room: 'Cabina 1' }
const mariana: SpecialistFixture = { id: 11, name: 'Mariana Ortega', areas: ['facial'], room: 'Cabina 3' }
const lucia: SpecialistFixture = { id: 9, name: 'Lucía Medina', areas: ['body'], room: 'Cabina 2' }

function appointment(overrides: Partial<AppointmentFixture> = {}): AppointmentFixture {
  return {
    id: 30,
    date: '2026-12-22',
    starts_at: '10:00',
    ends_at: '11:00',
    duration_minutes: 60,
    price: 950,
    status: 'pending',
    client_id: 12,
    client_name: 'Ana López',
    service_id: 2,
    service_name: 'Limpieza facial',
    area: 'facial',
    specialist_id: paola.id,
    specialist_name: paola.name,
    room: paola.room,
    ...overrides,
  }
}

function mockDetail({
  user = me,
  specialists = [paola, mariana, lucia],
  appointments = [appointment()],
  update,
}: {
  user?: Parameters<typeof meDocument>[0]
  specialists?: SpecialistFixture[]
  appointments?: AppointmentFixture[]
  update?: (changes: Record<string, unknown>) => { status: number; body?: unknown } | undefined
} = {}) {
  const agenda = appointments.map((item) => ({ ...item }))
  return mockApi((url, init) => {
    if (url.startsWith('/api/me')) return { status: 200, body: meDocument(user) }
    if (url === '/api/specialists') return { status: 200, body: specialistsDocument(specialists) }
    if (url === '/api/services') return { status: 200, body: servicesDocument([]) }
    const patch = url.match(/^\/api\/appointments\/(\d+)$/)
    if (patch !== null && init?.method === 'PATCH') {
      const changes = (sentDocument(init) as { data: { attributes: Record<string, unknown> } }).data.attributes
      const refused = update?.(changes)
      if (refused !== undefined) return refused
      const item = agenda.find((candidate) => String(candidate.id) === patch[1])!
      if (typeof changes.status === 'string') item.status = changes.status as AppointmentFixture['status']
      if (typeof changes.specialist_id === 'string') {
        const specialist = specialists.find((candidate) => String(candidate.id) === changes.specialist_id)!
        Object.assign(item, { specialist_id: specialist.id, specialist_name: specialist.name, room: specialist.room })
      }
      return { status: 200, body: { data: {} } }
    }
    const moving = url.match(/^\/api\/appointments\/(\d+)\/reschedule$/)
    if (moving !== null && init?.method === 'POST') {
      const changes = (sentDocument(init) as { data: { attributes: Record<string, string> } }).data.attributes
      const refused = update?.(changes)
      if (refused !== undefined) return refused
      const item = agenda.find((candidate) => String(candidate.id) === moving[1])!
      const specialist = specialists.find((candidate) => String(candidate.id) === changes.specialist_id)!
      Object.assign(item, {
        date: changes.date,
        starts_at: changes.time,
        status: 'pending',
        specialist_id: specialist.id,
        specialist_name: specialist.name,
        room: specialist.room,
      })
      return { status: 200, body: { data: {} } }
    }
    if (url.startsWith('/api/appointments?date=')) {
      const date = new URL(url, 'http://localhost').searchParams.get('date')
      // As the server does, cancelled appointments leave the day.
      const shown = agenda.filter((item) => item.date === date && item.status !== 'cancelled')
      return { status: 200, body: appointmentsDocument(shown) }
    }
    return undefined
  })
}

async function openDetail(user: ReturnType<typeof userEvent.setup>, name = /^10:00, Ana López/) {
  // The first render of the file loads the agenda and its calendar, which is slow under the whole suite.
  await user.click(await screen.findByRole('button', { name }, { timeout: 6000 }))
  return screen.findByRole('dialog', { name: 'Ana López' })
}

describe('appointment detail', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // Tuesday 22 December 2026, 12:20 at the clinic.
    vi.setSystemTime(new Date('2026-12-22T18:20:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the appointment as in the design and moves it to its next state', async () => {
    const user = userEvent.setup()
    const fetchMock = mockDetail()
    renderApp('/agenda')

    const dialog = await openDetail(user)
    expect(within(dialog).getByText('Martes 22 de diciembre, 10:00')).toBeInTheDocument()
    expect(within(dialog).getByText('Por confirmar')).toBeInTheDocument()
    expect(within(dialog).getByText('Facial')).toBeInTheDocument()
    const facts = Object.fromEntries(
      within(dialog)
        .getAllByRole('term')
        .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
    )
    expect(facts).toMatchObject({ Servicio: 'Limpieza facial', Duración: '60 min', Lugar: 'Cabina 1', Precio: '$950' })
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar cita' }))

    expect(await screen.findByText('Ana López: confirmada')).toBeInTheDocument()
    const patch = fetchMock.mock.calls.find(
      ([input, init]) => input === '/api/appointments/30' && init?.method === 'PATCH',
    )
    expect(sentDocument(patch?.[1])).toEqual({
      data: { type: 'appointments', id: '30', attributes: { status: 'confirmed' } },
    })
    expect(await within(dialog).findByRole('button', { name: 'Registrar llegada' })).toBeInTheDocument()
    expect(within(dialog).getByText('Confirmada')).toBeInTheDocument()
  }, 10_000)

  it('marks that she did not come only before she arrives, and offers nothing once it is over', async () => {
    const user = userEvent.setup()
    const fetchMock = mockDetail({
      appointments: [appointment(), appointment({ id: 31, starts_at: '11:00', ends_at: '12:00', status: 'finished' })],
    })
    renderApp('/agenda')

    let dialog = await openDetail(user)
    await user.click(within(dialog).getByRole('button', { name: 'Marcar que no asistió' }))
    expect(await screen.findByText('Ana López: no asistió')).toBeInTheDocument()
    const patch = fetchMock.mock.calls.find(
      ([input, init]) => input === '/api/appointments/30' && init?.method === 'PATCH',
    )
    expect(sentDocument(patch?.[1])).toMatchObject({ data: { attributes: { status: 'no_show' } } })
    expect(await within(dialog).findByText('No asistió')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Marcar que no asistió' })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Confirmar cita' })).not.toBeInTheDocument()
    await user.keyboard('{Escape}')

    dialog = await openDetail(user, /^11:00, Ana López/)
    expect(within(dialog).getByText('Terminada')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /cita|llegada|atención|asistió/ })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('combobox', { name: 'Atiende' })).not.toBeInTheDocument()
    expect(within(dialog).getByText('Paola Ríos')).toBeInTheDocument()
  }, 10_000)

  it('hands it to another specialist of the area, saying who is busy at that time', async () => {
    const user = userEvent.setup()
    const fetchMock = mockDetail({
      appointments: [
        appointment(),
        appointment({ id: 32, starts_at: '10:30', ends_at: '11:30', client_name: 'Sofía Ruiz', specialist_id: 11 }),
      ],
      specialists: [paola, mariana, lucia, { id: 13, name: 'Renata Gil', areas: ['facial'], room: 'Cabina 4' }],
    })
    renderApp('/agenda')

    const dialog = await openDetail(user)
    await user.click(within(dialog).getByRole('combobox', { name: 'Atiende' }))
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      'Paola Ríos',
      'Mariana Ortega (ocupada)',
      'Renata Gil',
    ])
    await user.click(screen.getByRole('option', { name: 'Renata Gil' }))

    expect(await screen.findByText('Ahora la atiende Renata Gil')).toBeInTheDocument()
    const patch = fetchMock.mock.calls.find(
      ([input, init]) => input === '/api/appointments/30' && init?.method === 'PATCH',
    )
    expect(sentDocument(patch?.[1])).toMatchObject({ data: { attributes: { specialist_id: '13' } } })
  }, 10_000)

  it('keeps showing who attends it when she no longer attends the area', async () => {
    const user = userEvent.setup()
    // Laura left the clinic: she is no longer among the specialists, but her appointment still is hers.
    mockDetail({
      appointments: [appointment({ specialist_id: 20, specialist_name: 'Laura Pérez', room: 'Cabina 5' })],
    })
    renderApp('/agenda')

    const dialog = await openDetail(user)
    const attends = within(dialog).getByRole('combobox', { name: 'Atiende' })
    expect(attends).toHaveTextContent('Laura Pérez')
    await user.click(attends)
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      'Laura Pérez',
      'Paola Ríos',
      'Mariana Ortega',
    ])
  }, 10_000)

  it('shows what the server refuses', async () => {
    const user = userEvent.setup()
    mockDetail({
      update: () => ({
        status: 422,
        body: validationErrorDocument({ specialist_id: 'Mariana Ortega ya atiende a Sofía Ruiz a las 10:30.' }),
      }),
    })
    renderApp('/agenda')

    const dialog = await openDetail(user)
    await user.click(within(dialog).getByRole('combobox', { name: 'Atiende' }))
    await user.click(await screen.findByRole('option', { name: 'Mariana Ortega' }))

    expect(await within(dialog).findByText('Mariana Ortega ya atiende a Sofía Ruiz a las 10:30.')).toBeInTheDocument()
  }, 10_000)

  it('lets a specialist move her appointment along, without handing it to someone else', async () => {
    const user = userEvent.setup()
    mockDetail({
      user: {
        id: paola.id,
        name: paola.name,
        email: 'paola@belleclinique.test',
        role: 'Especialista' as const,
        permissions: ['appointments.view', 'appointments.update'],
      },
      // Without clients.view the server says she may not open the file.
      appointments: [appointment({ can_view_client: false })],
    })
    renderApp('/agenda')

    const dialog = await openDetail(user)
    expect(within(dialog).getByRole('button', { name: 'Confirmar cita' })).toBeInTheDocument()
    expect(within(dialog).queryByText('Atiende')).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('link', { name: 'Abrir expediente' })).not.toBeInTheDocument()
  }, 10_000)

  it('opens the file only when the server says she may, as for a patient she attends but is not in her charge', async () => {
    const user = userEvent.setup()
    mockDetail({
      user: {
        id: paola.id,
        name: paola.name,
        email: 'paola@belleclinique.test',
        role: 'Especialista' as const,
        permissions: ['appointments.view', 'clients.view'],
      },
      appointments: [
        appointment({ can_view_client: true }),
        appointment({ id: 31, starts_at: '11:00', ends_at: '12:00', status: 'finished', can_view_client: false }),
      ],
    })
    renderApp('/agenda')

    let dialog = await openDetail(user)
    expect(within(dialog).getByRole('link', { name: 'Abrir expediente' })).toHaveAttribute('href', '/pacientes/12')
    await user.keyboard('{Escape}')

    dialog = await openDetail(user, /^11:00, Ana López/)
    expect(within(dialog).queryByRole('link', { name: 'Abrir expediente' })).not.toBeInTheDocument()
  }, 10_000)

  it('only shows the appointment to whoever may not change it, and opens the file to whoever may see it', async () => {
    const user = userEvent.setup()
    mockDetail({ user: { ...me, role: 'Asistente' as const, permissions: ['appointments.view', 'clients.view'] } })
    renderApp('/agenda')

    const dialog = await openDetail(user)
    expect(
      within(dialog).queryByRole('button', { name: /Confirmar cita|Marcar que no asistió|Cancelar cita|Reagendar/ }),
    ).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('combobox', { name: 'Atiende' })).not.toBeInTheDocument()
    expect(within(dialog).getByText('Paola Ríos')).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'Abrir expediente' })).toHaveAttribute('href', '/pacientes/12')
  }, 10_000)

  it('cancels it after asking, freeing its time, until the patient is attended', async () => {
    const user = userEvent.setup()
    const fetchMock = mockDetail({
      appointments: [
        appointment(),
        appointment({ id: 31, starts_at: '11:00', ends_at: '12:00', status: 'in_progress' }),
      ],
    })
    renderApp('/agenda')

    let dialog = await openDetail(user)
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar cita' }))
    let confirm = await screen.findByRole('alertdialog', { name: '¿Cancelar la cita de Ana López?' })
    expect(confirm).toHaveAccessibleDescription('Las 10:00 con Paola Ríos quedan libres para otra cita.')
    await user.click(within(confirm).getByRole('button', { name: 'Volver' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(false)

    await user.click(within(dialog).getByRole('button', { name: 'Cancelar cita' }))
    confirm = await screen.findByRole('alertdialog', { name: '¿Cancelar la cita de Ana López?' })
    await user.click(within(confirm).getByRole('button', { name: 'Cancelar cita' }))

    expect(await screen.findByText('Ana López: cancelada')).toBeInTheDocument()
    const patch = fetchMock.mock.calls.find(
      ([input, init]) => input === '/api/appointments/30' && init?.method === 'PATCH',
    )
    expect(sentDocument(patch?.[1])).toMatchObject({ data: { attributes: { status: 'cancelled' } } })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Ana López' })).not.toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /^10:00, Ana López/ })).not.toBeInTheDocument()

    dialog = await openDetail(user, /^11:00, Ana López/)
    expect(within(dialog).queryByRole('button', { name: 'Cancelar cita' })).not.toBeInTheDocument()
  }, 15_000)

  it('does not let a specialist cancel', async () => {
    const user = userEvent.setup()
    mockDetail({
      user: {
        id: paola.id,
        name: paola.name,
        email: 'paola@belleclinique.test',
        role: 'Especialista' as const,
        permissions: ['appointments.view', 'appointments.update'],
      },
    })
    renderApp('/agenda')

    const dialog = await openDetail(user)
    expect(within(dialog).getByRole('button', { name: 'Confirmar cita' })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Cancelar cita' })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Reagendar' })).not.toBeInTheDocument()
  }, 10_000)

  it('reschedules only before the patient arrives', async () => {
    const user = userEvent.setup()
    mockDetail({ appointments: [appointment({ status: 'waiting' })] })
    renderApp('/agenda')

    const dialog = await openDetail(user)
    expect(within(dialog).getByRole('button', { name: 'Iniciar atención' })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Reagendar' })).not.toBeInTheDocument()
  }, 10_000)

  it('reschedules it to another day, time and specialist, keeping its service', async () => {
    const user = userEvent.setup()
    const fetchMock = mockDetail({
      appointments: [
        appointment({ status: 'confirmed' }),
        appointment({ id: 40, date: '2026-12-23', starts_at: '16:00', ends_at: '17:00', client_name: 'Sofía Ruiz' }),
      ],
    })
    renderApp('/agenda')

    await user.click(within(await openDetail(user)).getByRole('button', { name: 'Reagendar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reagendar cita' })
    expect(dialog).toHaveAccessibleDescription('Conserva el servicio, la duración y el precio.')
    const facts = Object.fromEntries(
      within(dialog)
        .getAllByRole('term')
        .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
    )
    expect(facts).toEqual({ Paciente: 'Ana López', Servicio: 'Limpieza facial, 60 min' })
    expect(within(dialog).getByLabelText('Fecha')).toHaveValue('2026-12-22')
    expect(within(dialog).getByRole('combobox', { name: 'Hora' })).toHaveTextContent('10:00')
    expect(within(dialog).getByRole('radio', { name: 'Paola Ríos' })).toBeChecked()
    const submit = within(dialog).getByRole('button', { name: 'Reagendar cita' })
    expect(submit).toBeDisabled()

    await user.clear(within(dialog).getByLabelText('Fecha'))
    await user.type(within(dialog).getByLabelText('Fecha'), '2026-12-23')
    await user.click(within(dialog).getByRole('combobox', { name: 'Hora' }))
    await user.click(await screen.findByRole('option', { name: '16:00' }))
    expect(await within(dialog).findByRole('radio', { name: 'Paola Ríos' })).toHaveAccessibleDescription(
      'Ocupada hasta 17:00',
    )
    await user.click(within(dialog).getByRole('radio', { name: 'Mariana Ortega' }))
    await user.click(submit)

    expect(
      await screen.findByText('Cita de Ana López movida al miércoles 23 de diciembre a las 16:00 con Mariana Ortega'),
    ).toBeInTheDocument()
    const post = fetchMock.mock.calls.find(([input]) => input === '/api/appointments/30/reschedule')
    expect(sentDocument(post?.[1])).toEqual({
      data: {
        type: 'appointments',
        id: '30',
        attributes: { date: '2026-12-23', time: '16:00', specialist_id: String(mariana.id) },
      },
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /^10:00, Ana López/ })).not.toBeInTheDocument()
  }, 15_000)

  it('moves it to the only one who attends the area when hers no longer does', async () => {
    const user = userEvent.setup()
    const fetchMock = mockDetail({ specialists: [{ ...paola, areas: ['injectable'] }, mariana, lucia] })
    renderApp('/agenda')

    await user.click(within(await openDetail(user)).getByRole('button', { name: 'Reagendar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reagendar cita' })
    await user.click(within(dialog).getByRole('combobox', { name: 'Hora' }))
    await user.click(await screen.findByRole('option', { name: '16:00' }))
    await user.click(within(dialog).getByRole('button', { name: 'Reagendar cita' }))

    expect(
      await screen.findByText('Cita de Ana López movida al martes 22 de diciembre a las 16:00 con Mariana Ortega'),
    ).toBeInTheDocument()
    const post = fetchMock.mock.calls.find(([input]) => input === '/api/appointments/30/reschedule')
    expect(sentDocument(post?.[1])).toMatchObject({ data: { attributes: { specialist_id: String(mariana.id) } } })
  }, 10_000)

  it('says on its field why the server refused, and goes back to the detail on «Cancelar»', async () => {
    const user = userEvent.setup()
    mockDetail({
      update: () => ({
        status: 422,
        body: validationErrorDocument({ time: 'Paola Ríos ya atiende a Sofía Ruiz a las 13:00. Elige otra hora.' }),
      }),
    })
    renderApp('/agenda')

    await user.click(within(await openDetail(user)).getByRole('button', { name: 'Reagendar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reagendar cita' })
    await user.click(within(dialog).getByRole('combobox', { name: 'Hora' }))
    await user.click(await screen.findByRole('option', { name: '12:30' }))
    await user.click(within(dialog).getByRole('button', { name: 'Reagendar cita' }))

    expect(
      await within(dialog).findByText('Paola Ríos ya atiende a Sofía Ruiz a las 13:00. Elige otra hora.'),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Ana López' })).toBeInTheDocument()
  }, 10_000)
})
