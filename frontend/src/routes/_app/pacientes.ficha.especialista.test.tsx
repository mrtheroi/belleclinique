import { act, screen, within } from '@testing-library/react'
import { focusManager } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import {
  clientDocument,
  clientFixture,
  clientsDocument,
  meDocument,
  sentDocument,
  validationErrorDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const mariana = { id: '7', name: 'Dra. Mariana Ortega' }
const paola = { id: '9', name: 'Paola Ríos' }
const lucia = clientFixture({ id: 2, name: 'Lucía Fernández Ortiz', specialist: mariana })

const specialists = {
  data: [
    {
      type: 'specialists',
      id: mariana.id,
      attributes: { name: mariana.name, areas: ['injectable', 'body'], room: 'Consultorio 1', patients: 3 },
    },
    {
      type: 'specialists',
      id: paola.id,
      attributes: { name: paola.name, areas: ['facial'], room: 'Cabina 2', patients: 1 },
    },
  ],
  links: { self: 'http://localhost:8000/api/specialists' },
}

type Handler = Parameters<typeof mockApi>[0]

function pathOf(url: string): string {
  return url.split('?')[0] ?? url
}

function mockFileApi(client = lucia, extra: Handler = () => undefined, user: Parameters<typeof meDocument>[0] = me) {
  return mockApi((url, init) => {
    const handled = extra(pathOf(url), init)
    if (handled !== undefined) return handled
    if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(user) }
    if (pathOf(url) === '/api/specialists') return { status: 200, body: specialists }
    if (pathOf(url) === `/api/clients/${client.id}/specialist-changes`) return { status: 200, body: { data: [] } }
    if (pathOf(url) === `/api/clients/${client.id}/notes`) return { status: 200, body: { data: [] } }
    if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument([client]) }
    if (pathOf(url) === `/api/clients/${client.id}`) return { status: 200, body: clientDocument(client) }
    if (pathOf(url) === `/api/clients/${client.id}/clinical-history`) return { status: 200, body: { data: null } }
    return undefined
  })
}

function movesSent(fetchMock: ReturnType<typeof mockApi>) {
  return fetchMock.mock.calls
    .filter(([input, init]) => pathOf(String(input)) === '/api/clients/2/specialist-changes' && init?.method === 'POST')
    .map(([, init]) => sentDocument(init))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('specialist in charge on the file', () => {
  it('shows who is in charge, with her areas and room', async () => {
    mockFileApi()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    expect(await within(card).findByText(mariana.name)).toBeInTheDocument()
    expect(await within(card).findByText('Inyectables y corporales, Consultorio 1')).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Cambiar especialista' })).toBeInTheDocument()
  })

  it('says what happens while nobody is in charge, and offers to assign one', async () => {
    mockFileApi({ ...lucia, specialist: null })
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    expect(
      within(card).getByText(
        'Todavía no tiene. Mientras tanto, solo ve su expediente quien lo atienda, durante la cita.',
      ),
    ).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Asignar especialista' })).toBeInTheDocument()
  })
  it('offers the change only to people whose role can update patients', async () => {
    mockFileApi(lucia, undefined, { ...me, role: 'Asistente', permissions: ['clients.view'] })
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    expect(await within(card).findByText(mariana.name)).toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: 'Cambiar especialista' })).not.toBeInTheDocument()
  })

  it('never offers a specialist to move a patient, even with the permission', async () => {
    mockFileApi(lucia, undefined, { ...me, role: 'Especialista', permissions: ['clients.view', 'clients.update'] })
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    expect(await within(card).findByText(mariana.name)).toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: 'Cambiar especialista' })).not.toBeInTheDocument()
  })
  it('assigns a specialist to a patient nobody has in charge', async () => {
    let assigned = false
    const fetchMock = mockFileApi({ ...lucia, specialist: null }, (url, init) => {
      if (url === '/api/clients/2/specialist-changes' && init?.method === 'POST') {
        assigned = true
        return {
          status: 201,
          body: {
            data: {
              type: 'specialist-changes',
              id: '5',
              attributes: {
                from_name: null,
                to_name: paola.name,
                moved_by_name: me.name,
                moved_at: '2026-12-27T10:00:00-06:00',
              },
            },
          },
        }
      }
      if (url === '/api/clients/2' && assigned)
        return { status: 200, body: clientDocument({ ...lucia, specialist: paola }) }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    await user.click(within(card).getByRole('button', { name: 'Asignar especialista' }))
    const dialog = await screen.findByRole('dialog', { name: 'Asignar especialista' })
    expect(
      within(dialog).getByText(`${lucia.name} solo puede tener una especialista a cargo a la vez.`),
    ).toBeInTheDocument()
    const options = within(dialog).getByRole('radiogroup', { name: 'Especialista a cargo' })
    expect(within(options).getAllByRole('radio')).toHaveLength(2)
    expect(within(options).getByText('3 pacientes')).toBeInTheDocument()
    expect(within(options).getByText('1 paciente')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Asignar especialista' })).toBeDisabled()

    await user.click(within(options).getByRole('radio', { name: new RegExp(paola.name) }))
    expect(
      within(dialog).getByText(`${paola.name} verá todo su historial: historia clínica, sesiones, fotos y notas.`),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Asignar especialista' }))

    expect(await screen.findByRole('status')).toHaveTextContent(`${lucia.name} ahora está a cargo de ${paola.name}`)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(movesSent(fetchMock)).toEqual([
      { data: { type: 'specialist-changes', attributes: { specialist_id: paola.id } } },
    ])
    expect(await within(card).findByText(paola.name)).toBeInTheDocument()
  })
  it('changes who is in charge, or leaves the patient with nobody in charge', async () => {
    let moved = false
    const fetchMock = mockFileApi(lucia, (url, init) => {
      if (url === '/api/clients/2/specialist-changes' && init?.method === 'POST') {
        moved = true
        return { status: 201, body: { data: { type: 'specialist-changes', id: '6', attributes: {} } } }
      }
      if (url === '/api/clients/2' && moved)
        return { status: 200, body: clientDocument({ ...lucia, specialist: null }) }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    await user.click(within(card).getByRole('button', { name: 'Cambiar especialista' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cambiar especialista' })
    const options = within(dialog).getByRole('radiogroup', { name: 'Especialista a cargo' })
    expect(await within(options).findByText('A cargo ahora')).toBeInTheDocument()
    expect(within(options).getByRole('radio', { name: new RegExp(mariana.name) })).toBeDisabled()

    await user.click(within(options).getByRole('radio', { name: new RegExp(paola.name) }))
    expect(within(dialog).getByText(`${mariana.name} dejará de verlo.`)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Cambiar especialista' })).toBeEnabled()

    await user.click(within(options).getByRole('radio', { name: 'Dejar sin especialista a cargo' }))
    expect(within(dialog).queryByText(/verá todo su historial/)).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Dejar sin especialista' }))

    expect(await screen.findByRole('status')).toHaveTextContent(`${lucia.name} quedó sin especialista a cargo`)
    expect(movesSent(fetchMock)).toEqual([
      { data: { type: 'specialist-changes', attributes: { specialist_id: null } } },
    ])
    expect(
      await within(card).findByText(
        'Todavía no tiene. Mientras tanto, solo ve su expediente quien lo atienda, durante la cita.',
      ),
    ).toBeInTheDocument()
  })

  it('says when there is no other specialist to choose', async () => {
    mockFileApi(lucia, (url) =>
      url === '/api/specialists' ? { status: 200, body: { ...specialists, data: [specialists.data[0]] } } : undefined,
    )
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    await user.click(within(card).getByRole('button', { name: 'Cambiar especialista' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cambiar especialista' })
    expect(
      await within(dialog).findByText('No hay otra especialista. Para agregar una, márcala en Usuarios.'),
    ).toBeInTheDocument()
  })
  it('keeps the dialog open with what the server says when it rejects the change', async () => {
    mockFileApi(lucia, (url, init) =>
      url === '/api/clients/2/specialist-changes' && init?.method === 'POST'
        ? { status: 422, body: validationErrorDocument({ specialist_id: 'Elige a alguien que sea especialista.' }) }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    await user.click(within(card).getByRole('button', { name: 'Cambiar especialista' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cambiar especialista' })
    await user.click(await within(dialog).findByRole('radio', { name: new RegExp(paola.name) }))
    await user.click(within(dialog).getByRole('button', { name: 'Cambiar especialista' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Elige a alguien que sea especialista.')
  })
  it('says so in the dialog when the change could not be saved for another reason (assumed message)', async () => {
    mockFileApi(lucia, (url, init) =>
      url === '/api/clients/2/specialist-changes' && init?.method === 'POST' ? { status: 500, body: {} } : undefined,
    )
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    await user.click(within(card).getByRole('button', { name: 'Cambiar especialista' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cambiar especialista' })
    await user.click(await within(dialog).findByRole('radio', { name: new RegExp(paola.name) }))
    await user.click(within(dialog).getByRole('button', { name: 'Cambiar especialista' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'No pudimos cambiar la especialista. Inténtalo de nuevo.',
    )
  })
  it('shows the last three changes, newest first, and all of them on request', async () => {
    const change = (id: string, from: string | null, to: string | null, at: string) => ({
      type: 'specialist-changes',
      id,
      attributes: { from_name: from, to_name: to, moved_by_name: 'Ana Torres', moved_at: at },
    })
    mockFileApi(lucia, (url, init) =>
      url === '/api/clients/2/specialist-changes' && (init?.method ?? 'GET') === 'GET'
        ? {
            status: 200,
            body: {
              data: [
                change('4', paola.name, mariana.name, '2026-12-27T12:00:00-06:00'),
                change('3', null, paola.name, '2026-12-20T12:00:00-06:00'),
                change('2', mariana.name, null, '2026-11-15T12:00:00-06:00'),
                change('1', null, mariana.name, '2026-10-01T12:00:00-06:00'),
              ],
            },
          }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    expect(await within(card).findByRole('heading', { name: 'Historial de cambios' })).toBeInTheDocument()
    const changes = () =>
      within(card)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    expect(changes()).toEqual([
      `${paola.name}${mariana.name}27 dic 2026, Ana Torres`,
      `Se asignó a ${paola.name}20 dic 2026, Ana Torres`,
      `Se quitó a ${mariana.name}15 nov 2026, Ana Torres`,
    ])
    await user.click(within(card).getByRole('button', { name: 'Ver los 4 cambios' }))
    expect(changes()).toHaveLength(4)
    expect(changes()[3]).toBe(`Se asignó a ${mariana.name}1 oct 2026, Ana Torres`)
    expect(within(card).queryByRole('button', { name: 'Ver los 4 cambios' })).not.toBeInTheDocument()
  })
  it('says in the personal data who is in charge and when it last changed', async () => {
    mockFileApi(lucia, (url, init) =>
      url === '/api/clients/2/specialist-changes' && (init?.method ?? 'GET') === 'GET'
        ? {
            status: 200,
            body: {
              data: [
                {
                  type: 'specialist-changes',
                  id: '1',
                  attributes: {
                    from_name: null,
                    to_name: mariana.name,
                    moved_by_name: 'Ana Torres',
                    moved_at: '2026-12-20T12:00:00-06:00',
                  },
                },
              ],
            },
          }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    await user.click(await screen.findByRole('button', { name: 'Datos personales' }))
    const dialog = await screen.findByRole('dialog', { name: 'Datos personales' })
    const inCharge = within(dialog).getByRole('group', { name: 'Especialista a cargo' })
    expect(within(inCharge).getByText(mariana.name)).toBeInTheDocument()
    expect(await within(inCharge).findByText('Último cambio: 20 dic 2026, Ana Torres')).toBeInTheDocument()
  })

  it('says «Sin asignar» in the personal data while nobody is in charge', async () => {
    mockFileApi({ ...lucia, specialist: null })
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    await user.click(await screen.findByRole('button', { name: 'Datos personales' }))
    const dialog = await screen.findByRole('dialog', { name: 'Datos personales' })
    expect(
      within(within(dialog).getByRole('group', { name: 'Especialista a cargo' })).getByText('Sin asignar'),
    ).toBeInTheDocument()
  })

  it('keeps the choice while the change is being saved, and announces the one saved', async () => {
    let moved = false
    const fetchMock = mockFileApi(lucia, (url) =>
      url === '/api/clients/2' && moved
        ? { status: 200, body: clientDocument({ ...lucia, specialist: paola }) }
        : undefined,
    )
    let answer: (response: Response) => void = () => undefined
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
      String(input) === '/api/clients/2/specialist-changes' && init?.method === 'POST'
        ? new Promise<Response>((resolve) => {
            answer = resolve
          })
        : fetchMock(input, init),
    )
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    await user.click(within(card).getByRole('button', { name: 'Cambiar especialista' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cambiar especialista' })
    await user.click(await within(dialog).findByRole('radio', { name: new RegExp(paola.name) }))
    await user.click(within(dialog).getByRole('button', { name: 'Cambiar especialista' }))

    expect(within(dialog).getByRole('radio', { name: 'Dejar sin especialista a cargo' })).toBeDisabled()
    moved = true
    answer(
      new Response(JSON.stringify({ data: { type: 'specialist-changes', id: '7', attributes: {} } }), { status: 201 }),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(`${lucia.name} ahora está a cargo de ${paola.name}`)
  })
  it('does not unassign the patient when the chosen specialist is gone from the list', async () => {
    let paolaSuspended = false
    const fetchMock = mockFileApi(lucia, (url) =>
      url === '/api/specialists' && paolaSuspended
        ? { status: 200, body: { ...specialists, data: [specialists.data[0]] } }
        : undefined,
    )
    const user = userEvent.setup()
    renderApp('/pacientes/2')

    const card = await screen.findByRole('region', { name: 'Especialista a cargo' })
    await user.click(within(card).getByRole('button', { name: 'Cambiar especialista' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cambiar especialista' })
    await user.click(await within(dialog).findByRole('radio', { name: new RegExp(paola.name) }))
    paolaSuspended = true
    act(() => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    expect(
      await within(dialog).findByText('No hay otra especialista. Para agregar una, márcala en Usuarios.'),
    ).toBeInTheDocument()

    expect(within(dialog).getByRole('button', { name: 'Cambiar especialista' })).toBeDisabled()
    expect(movesSent(fetchMock)).toEqual([])
    focusManager.setFocused(undefined)
  })
})
