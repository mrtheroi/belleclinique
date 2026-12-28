import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  type AppointmentFixture,
  type SpecialistFixture,
  appointmentsDocument,
  meDocument,
  specialistsDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const paola: SpecialistFixture = { id: 7, name: 'Paola Ríos', areas: ['facial', 'injectable'], room: 'Cabina 1' }
const lucia: SpecialistFixture = { id: 9, name: 'Lucía Medina', areas: ['body'], room: 'Cabina 2' }

function appointment(overrides: Partial<AppointmentFixture> & Pick<AppointmentFixture, 'id'>): AppointmentFixture {
  return {
    date: '2026-12-22',
    starts_at: '09:30',
    ends_at: '10:00',
    duration_minutes: 30,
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

const day = [
  appointment({ id: 1 }),
  appointment({
    id: 2,
    starts_at: '11:00',
    ends_at: '12:00',
    duration_minutes: 60,
    status: 'confirmed',
    client_name: 'Sofía Ruiz',
    service_name: 'Drenaje linfático',
    area: 'body',
    specialist_id: lucia.id,
    specialist_name: lucia.name,
    room: lucia.room,
  }),
]

function mockAgenda({
  user = me,
  specialists = [paola, lucia],
  appointments = day,
}: {
  user?: Parameters<typeof meDocument>[0]
  specialists?: SpecialistFixture[]
  appointments?: AppointmentFixture[]
} = {}) {
  return mockApi((url) => {
    if (url.startsWith('/api/me')) return { status: 200, body: meDocument(user) }
    if (url === '/api/specialists') return { status: 200, body: specialistsDocument(specialists) }
    if (url.startsWith('/api/appointments?date=')) {
      const date = new URL(url, 'http://localhost').searchParams.get('date')
      return { status: 200, body: appointmentsDocument(appointments.filter((item) => item.date === date)) }
    }
    return undefined
  })
}

describe('agenda of the day', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // Tuesday 22 December 2026, 12:20 at the clinic (America/Mexico_City, UTC-6).
    vi.setSystemTime(new Date('2026-12-22T18:20:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows one column per specialist with her appointments of today, as in the design', async () => {
    const fetchMock = mockAgenda()

    renderApp('/agenda')

    // The first render of the file also loads the screen's modules (the calendar among them): under a full run it
    // can take longer than the usual wait.
    expect(
      await screen.findByRole('heading', { name: 'Martes 22 de diciembre' }, { timeout: 6000 }),
    ).toBeInTheDocument()
    expect(await screen.findByText('2 citas, 1 por confirmar')).toBeInTheDocument()
    const paolaColumn = screen.getByRole('region', { name: 'Paola Ríos' })
    expect(within(paolaColumn).getByText('Faciales y inyectables, cabina 1')).toBeInTheDocument()
    expect(
      within(paolaColumn).getByRole('button', { name: '09:30, Ana López, Limpieza facial, Por confirmar' }),
    ).toBeInTheDocument()
    const luciaColumn = screen.getByRole('region', { name: 'Lucía Medina' })
    expect(within(luciaColumn).getByText('Corporales, cabina 2')).toBeInTheDocument()
    expect(
      within(luciaColumn).getByRole('button', { name: '11:00, Sofía Ruiz, Drenaje linfático, Confirmada' }),
    ).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input]) => input === '/api/appointments?date=2026-12-22')).toBe(true)
  }, 10_000)

  it('marks each state with the icon of the design', async () => {
    const states = [
      ['pending', 'circle-question-mark'],
      ['confirmed', 'check'],
      ['waiting', 'hourglass'],
      ['in_progress', 'play'],
      ['finished', 'check'],
      ['no_show', 'user-x'],
    ] as const
    mockAgenda({
      appointments: states.map(([status], index) =>
        appointment({ id: index + 1, starts_at: `${10 + index}:00`, ends_at: `${10 + index}:30`, status }),
      ),
    })
    renderApp('/agenda')

    const column = await screen.findByRole('region', { name: 'Paola Ríos' }, { timeout: 6000 })
    const icons = within(column)
      .getAllByRole('button', { name: /, Ana López, / })
      .map(
        (block) =>
          block
            .querySelector('svg')
            ?.getAttribute('class')
            ?.match(/lucide-([a-z-]+)/)?.[1],
      )
    expect(icons).toEqual(states.map(([, icon]) => icon))
  }, 10_000)

  it('moves to the previous and next day the clinic opens, skipping Sundays', async () => {
    const user = userEvent.setup()
    const fetchMock = mockAgenda({
      appointments: [...day, appointment({ id: 3, date: '2026-12-28', client_name: 'Marta Gil' })],
    })
    renderApp('/agenda')
    await screen.findByRole('heading', { name: 'Martes 22 de diciembre' })

    for (let step = 0; step < 4; step++) await user.click(screen.getByRole('button', { name: 'Día siguiente' }))
    expect(screen.getByRole('heading', { name: 'Sábado 26 de diciembre' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Día siguiente' }))
    expect(screen.getByRole('heading', { name: 'Lunes 28 de diciembre' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /^09:30, Marta Gil/ })).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input]) => input === '/api/appointments?date=2026-12-27')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Día anterior' }))
    expect(screen.getByRole('heading', { name: 'Sábado 26 de diciembre' })).toBeInTheDocument()

    expect(screen.getByRole('button', { name: '26 dic' })).toBeInTheDocument()
  })

  it('narrows the columns to one area, and says when nobody attends it', async () => {
    const user = userEvent.setup()
    mockAgenda({ specialists: [{ ...paola, areas: ['facial'] }, lucia] })
    renderApp('/agenda')
    await screen.findByText('2 citas, 1 por confirmar')

    await user.click(screen.getByRole('combobox', { name: 'Área' }))
    await user.click(screen.getByRole('option', { name: 'Corporales' }))

    expect(screen.queryByRole('region', { name: 'Paola Ríos' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Lucía Medina' })).toBeInTheDocument()
    expect(screen.getByText('1 cita, 0 por confirmar')).toBeInTheDocument()

    await user.click(screen.getByRole('combobox', { name: 'Área' }))
    await user.click(screen.getByRole('option', { name: 'Inyectables' }))

    expect(screen.getByText('Ninguna especialista atiende inyectables.')).toBeInTheDocument()
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('shows a specialist only her own column, without the area filter', async () => {
    mockAgenda({
      user: {
        id: paola.id,
        name: paola.name,
        email: 'paola@belleclinique.test',
        role: 'Especialista',
        permissions: ['appointments.view'],
      },
      appointments: day.slice(0, 1),
    })

    renderApp('/agenda')

    expect(await screen.findByText('Tu agenda: 1 cita, 1 por confirmar')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Paola Ríos' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Lucía Medina' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Área' })).not.toBeInTheDocument()
  })

  it('says when a day has no appointments, for the assistant and for a specialist', async () => {
    const user = userEvent.setup()
    mockAgenda({ appointments: [] })
    renderApp('/agenda')

    expect(await screen.findByText('Sin citas agendadas')).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'Paola Ríos' })).getByText('Sin citas este día'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Día siguiente' }))
    expect(await screen.findByText('Sin citas agendadas')).toBeInTheDocument()
  })

  it('tells a specialist her day is empty in her own words', async () => {
    mockAgenda({
      user: {
        id: paola.id,
        name: paola.name,
        email: 'paola@belleclinique.test',
        role: 'Especialista',
        permissions: ['appointments.view'],
      },
      appointments: [],
    })

    renderApp('/agenda')

    expect(await screen.findByText('Tu agenda: sin citas este día')).toBeInTheDocument()
    expect(
      screen.getByText('No tienes citas este día. Las que te asigne la asistente aparecerán aquí.'),
    ).toBeInTheDocument()
  })

  it('invites to mark a specialist when there is none yet', async () => {
    mockAgenda({ specialists: [], appointments: [] })

    renderApp('/agenda')

    expect(
      await screen.findByText(
        'Todavía no hay especialistas. Marca a alguien como especialista en Usuarios para abrir su agenda.',
      ),
    ).toBeInTheDocument()
  })

  it('keeps the column of someone who no longer attends while she has appointments that day', async () => {
    mockAgenda({ specialists: [paola] })

    renderApp('/agenda')

    const column = await screen.findByRole('region', { name: 'Lucía Medina' })
    expect(within(column).getByText('Ya no es especialista')).toBeInTheDocument()
    expect(within(column).getByRole('button', { name: /^11:00, Sofía Ruiz/ })).toBeInTheDocument()
  })

  it('marks the time now on today only, and strikes through who did not come', async () => {
    const user = userEvent.setup()
    mockAgenda({ appointments: [appointment({ id: 1, status: 'no_show' })] })
    renderApp('/agenda')

    expect(await screen.findByText('12:20')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: '09:30, Ana López, Limpieza facial, No asistió' })).toHaveClass(
      'line-through',
    )

    await user.click(screen.getByRole('button', { name: 'Día siguiente' }))
    expect(screen.queryByText('12:20')).not.toBeInTheDocument()
  })

  it('puts side by side a missed appointment and the one booked again at its time', async () => {
    mockAgenda({
      appointments: [
        appointment({ id: 1, status: 'no_show' }),
        appointment({ id: 2, client_name: 'Marta Gil' }),
        appointment({ id: 3, starts_at: '11:00', ends_at: '11:30', client_name: 'Sofía Ruiz' }),
      ],
    })
    renderApp('/agenda')

    const missed = await screen.findByRole('button', { name: /^09:30, Ana López/ })
    const again = screen.getByRole('button', { name: /^09:30, Marta Gil/ })
    const alone = screen.getByRole('button', { name: /^11:00, Sofía Ruiz/ })

    expect([missed.parentElement?.style.left, missed.parentElement?.style.width]).toEqual(['0%', '50%'])
    expect([again.parentElement?.style.left, again.parentElement?.style.width]).toEqual(['50%', '50%'])
    expect([alone.parentElement?.style.left, alone.parentElement?.style.width]).toEqual(['0%', '100%'])
  })

  it('follows the clinic clock, wherever the computer is', async () => {
    vi.stubEnv('TZ', 'Asia/Tokyo')
    // 03:20 of Wednesday in Tokyo is still 12:20 of Tuesday at the clinic.
    mockAgenda()
    renderApp('/agenda')

    expect(await screen.findByRole('heading', { name: 'Martes 22 de diciembre' })).toBeInTheDocument()
    expect(await screen.findByText('12:20')).toBeInTheDocument()
    vi.unstubAllEnvs()
  })

  it('keeps the area filter while it narrows the day, even when the day has a single column', async () => {
    const user = userEvent.setup()
    mockAgenda({ specialists: [{ ...paola, areas: ['facial'] }] })
    renderApp('/agenda')
    await screen.findByRole('region', { name: 'Lucía Medina' })

    await user.click(screen.getByRole('combobox', { name: 'Área' }))
    await user.click(screen.getByRole('option', { name: 'Corporales' }))
    await user.click(screen.getByRole('button', { name: 'Día siguiente' }))

    await user.click(await screen.findByRole('combobox', { name: 'Área' }))
    await user.click(screen.getByRole('option', { name: 'Todas las áreas' }))
    expect(await screen.findByRole('region', { name: 'Paola Ríos' })).toBeInTheDocument()
  })

  it('keeps under the area filter the column of someone who no longer attends, by the areas of her appointments', async () => {
    const user = userEvent.setup()
    mockAgenda({ specialists: [{ ...paola, areas: ['facial'] }] })
    renderApp('/agenda')
    await screen.findByRole('region', { name: 'Lucía Medina' })

    await user.click(screen.getByRole('combobox', { name: 'Área' }))
    await user.click(screen.getByRole('option', { name: 'Corporales' }))

    expect(screen.getByRole('region', { name: 'Lucía Medina' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Paola Ríos' })).not.toBeInTheDocument()
  })

  it('picks a day on the calendar, where Sundays are closed, and goes back to today', async () => {
    const user = userEvent.setup()
    mockAgenda({ appointments: [...day, appointment({ id: 3, date: '2026-12-28', client_name: 'Marta Gil' })] })
    renderApp('/agenda')
    await screen.findByRole('heading', { name: 'Martes 22 de diciembre' })

    await user.click(screen.getByRole('button', { name: 'Hoy' }))
    const calendar = await screen.findByRole('grid')
    expect(within(calendar).getByRole('button', { name: /domingo, 27 de diciembre/i })).toBeDisabled()
    await user.click(within(calendar).getByRole('button', { name: /lunes, 28 de diciembre/i }))

    expect(screen.getByRole('heading', { name: 'Lunes 28 de diciembre' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /^09:30, Marta Gil/ })).toBeInTheDocument()
    expect(screen.queryByRole('grid')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '28 dic' }))
    await user.click(within(await screen.findByRole('grid')).getByRole('button', { name: /martes, 22 de diciembre/i }))
    expect(screen.getByRole('heading', { name: 'Martes 22 de diciembre' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hoy' })).toBeInTheDocument()
  })

  describe('side panel of a single column', () => {
    const paolaUser = {
      id: paola.id,
      name: paola.name,
      email: 'paola@belleclinique.test',
      role: 'Especialista' as const,
      permissions: ['appointments.view'],
    }
    const busy = [
      appointment({ id: 1, status: 'finished' }),
      appointment({ id: 2, starts_at: '12:30', ends_at: '13:00', status: 'confirmed', client_name: 'Marta Gil' }),
      appointment({
        id: 3,
        starts_at: '14:00',
        ends_at: '15:00',
        duration_minutes: 60,
        status: 'waiting',
        client_name: 'Sofía Ruiz',
        service_name: 'Peeling químico',
      }),
      appointment({ id: 4, date: '2026-12-21', starts_at: '10:00', ends_at: '10:30' }),
    ]

    function panel(name: string) {
      return screen.getByRole('region', { name })
    }

    it('shows who comes next today, the one waiting first', async () => {
      mockAgenda({ user: paolaUser, appointments: busy })
      renderApp('/agenda')

      const next = await screen.findByRole('region', { name: 'Sigue' })
      expect(await within(next).findByText('Sofía Ruiz')).toBeInTheDocument()
      expect(within(next).getByText('14:00')).toBeInTheDocument()
      expect(within(next).getByText('Peeling químico')).toBeInTheDocument()
      expect(within(next).getByText('En espera')).toBeInTheDocument()
    })

    it('lists the free hours left today, from now on', async () => {
      mockAgenda({ user: paolaUser, appointments: busy })
      renderApp('/agenda')

      const free = await screen.findByRole('region', { name: 'Horas libres' })
      expect((await within(free).findAllByRole('listitem')).map((item) => item.textContent)).toEqual([
        '13:00 a 14:001 h',
        '15:00 a 18:003 h',
      ])
    })

    it('starts the free hours at the next quarter and leaves out gaps under 30 minutes', async () => {
      mockAgenda({
        user: paolaUser,
        appointments: [
          appointment({ id: 1, starts_at: '13:00', ends_at: '13:15', duration_minutes: 15 }),
          appointment({ id: 2, starts_at: '13:30', ends_at: '18:00', duration_minutes: 270 }),
        ],
      })
      renderApp('/agenda')

      const free = await screen.findByRole('region', { name: 'Horas libres' })
      expect((await within(free).findAllByRole('listitem')).map((item) => item.textContent)).toEqual([
        '12:30 a 13:0030 min',
      ])
    })

    it('offers no free hours on a Sunday, when the clinic is closed', async () => {
      // Sunday 27 December 2026, 10:00 at the clinic.
      vi.setSystemTime(new Date('2026-12-27T16:00:00Z'))
      mockAgenda({ user: paolaUser, appointments: [] })
      renderApp('/agenda')

      const free = await screen.findByRole('region', { name: 'Horas libres' })
      expect(await within(free).findByText('La clínica no abre los domingos.')).toBeInTheDocument()
      expect(within(free).queryByRole('listitem')).not.toBeInTheDocument()
    })

    it('says what is left on another day, without who comes next', async () => {
      const user = userEvent.setup()
      mockAgenda({ user: paolaUser, appointments: busy })
      renderApp('/agenda')
      await screen.findByRole('region', { name: 'Sigue' })

      await user.click(screen.getByRole('button', { name: 'Día anterior' }))
      expect(await within(panel('Horas libres')).findByText('Este día ya pasó.')).toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Sigue' })).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Día siguiente' }))
      await user.click(screen.getByRole('button', { name: 'Día siguiente' }))
      expect((await within(panel('Horas libres')).findAllByRole('listitem')).map((item) => item.textContent)).toEqual([
        '09:00 a 18:009 h',
      ])
    })

    it('says when nobody is left today and no gap remains', async () => {
      mockAgenda({
        user: paolaUser,
        appointments: [
          appointment({ id: 1, starts_at: '12:30', ends_at: '18:00', duration_minutes: 330, status: 'in_progress' }),
        ],
      })
      renderApp('/agenda')

      expect(
        await within(await screen.findByRole('region', { name: 'Sigue' })).findByText('No quedan citas por hoy.'),
      ).toBeInTheDocument()
      expect(within(panel('Horas libres')).getByText('No quedan huecos este día.')).toBeInTheDocument()
    })

    it('is not shown beside several columns', async () => {
      mockAgenda()
      renderApp('/agenda')
      await screen.findByText('2 citas, 1 por confirmar')

      expect(screen.queryByRole('region', { name: 'Horas libres' })).not.toBeInTheDocument()
    })
  })
})
