import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/lib/api-client'
import { validationErrors } from '@/lib/validation-errors'
import { clientQuery, clientsQuery, formatDate, registerClient, type NewClient } from '@/modules/clients/clients-api'
import { meDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

import captured from '@/test/captured-client-documents.json'

/** Documents the Laravel app really produced, captured by the clients verification. */
const real = (name: keyof typeof captured): unknown => captured[name]
const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }

afterEach(() => vi.unstubAllGlobals())

const queryFnOf = (opts: unknown) => (opts as { queryFn: (ctx: unknown) => Promise<unknown> }).queryFn({})

describe('frontend parses the real backend documents', () => {
  it('list document', async () => {
    const fetchMock = mockApi(() => ({ status: 200, body: real('list') }))
    const page = (await queryFnOf(clientsQuery(1, 'lu cía'))) as {
      clients: { id: string }[]
      total: number
      lastPage: number
    }
    expect(page.total).toBe(4)
    expect(page.lastPage).toBe(1 + 1)
    expect(typeof page.clients[0]?.id).toBe('string')
    const url = String(fetchMock.mock.calls[0]?.[0])
    expect(new URLSearchParams(url.split('?')[1]).get('filter[search]')).toBe('lu cía')
  })

  it('empty search document', async () => {
    mockApi(() => ({ status: 200, body: real('list-empty') }))
    const page = (await queryFnOf(clientsQuery(1, 'zzz'))) as { clients: unknown[]; total: number }
    expect(page.clients).toEqual([])
    expect(page.total).toBe(0)
  })

  it('show document', async () => {
    mockApi(() => ({ status: 200, body: real('show') }))
    const client = (await queryFnOf(clientQuery('4'))) as { id: string; birth_date: string; age: number }
    expect(client).toMatchObject({ id: '4', birth_date: '1990-05-14', age: 36 })
  })

  it('create sends a clients document and parses the 201', async () => {
    const fetchMock = mockApi(() => ({ status: 201, body: real('created') }))
    const input: NewClient = {
      name: 'Lucía Fernández',
      birth_date: '1990-05-14',
      marital_status: 'single',
      occupation: 'Contadora',
      language: 'Español',
      religion: 'Ninguna',
      address: 'Av. Juárez 1',
      allergies: 'Ninguna',
      phone: '55 1234 5678',
      email: 'l@example.com',
    }
    const created = await registerClient(input)
    expect(created.id).toBe('4')
    const sent = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      data: { type: string; attributes: Record<string, string> }
    }
    expect(sent.data.type).toBe('clients')
    expect(Object.keys(sent.data.attributes).sort()).toEqual(Object.keys(input).sort())
  })

  it('422 maps every field from the real error document', () => {
    const errors = validationErrors(new ApiError(422, real('invalid')))
    expect(errors).toMatchObject({
      name: 'Escribe nombre y apellido.',
      birth_date: 'Escribe una fecha de nacimiento válida.',
      marital_status: 'Elige soltero(a) o casado(a).',
      occupation: 'Escribe su profesión.',
      language: 'Escribe su lengua.',
      religion: 'Escribe su religión.',
      address: 'Escribe su domicilio.',
      allergies: 'Escribe sus alergias o «Ninguna».',
      phone: 'El teléfono debe tener 10 dígitos.',
      email: 'Escribe un correo válido.',
    })
  })

  it('formatDate has no timezone shift', () => {
    expect(formatDate('1990-01-01')).toBe('01/01/1990')
    expect(formatDate('2026-12-31')).toBe('31/12/2026')
  })
})

describe('screens with real documents', () => {
  it('client file renders the real show document and links to the clinical history', async () => {
    mockApi((url) => {
      const path = url.split('?')[0]
      if (path === '/api/me') return { status: 200, body: meDocument(me) }
      if (path === '/api/clients/4') return { status: 200, body: real('show') }
      return undefined
    })
    renderApp('/clientes/4')
    expect(await screen.findByText('36 años (14/05/1990)')).toBeInTheDocument()
    expect(screen.getByText('Soltero(a)')).toBeInTheDocument()
    expect(screen.queryByText(/Alergia:/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Llenar historia clínica' })).toHaveAttribute(
      'href',
      '/clientes/4/historia',
    )
  })

  it('new client dialog shows the real 422 messages next to their fields', async () => {
    const user = userEvent.setup()
    mockApi((url, init) => {
      const path = url.split('?')[0]
      if (path === '/api/me') return { status: 200, body: meDocument(me) }
      if (path === '/api/clients' && init?.method === 'POST') return { status: 422, body: real('invalid') }
      if (path === '/api/clients') return { status: 200, body: real('list') }
      return undefined
    })
    renderApp('/clientes')
    await user.click(await screen.findByRole('button', { name: 'Nuevo cliente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo cliente' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cliente' }))
    expect(await within(dialog).findByText('Escribe nombre y apellido.')).toBeInTheDocument()
    expect(within(dialog).getByText('El teléfono debe tener 10 dígitos.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Teléfono')).toHaveAttribute('aria-invalid', 'true')
    expect(within(dialog).queryByText('No pudimos guardar al cliente. Inténtalo de nuevo.')).not.toBeInTheDocument()
  })

  it('menu hides Clientes from an Asistente without clients.view and shows it with it', async () => {
    mockApi((url) =>
      url.split('?')[0] === '/api/me'
        ? { status: 200, body: meDocument({ ...me, role: 'Asistente', permissions: [] }) }
        : undefined,
    )
    renderApp('/')
    expect(await screen.findByText('Adriana Belmonte')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Clientes' })).not.toBeInTheDocument()
  })
})

it('menu shows Clientes once the Asistente has clients.view', async () => {
  mockApi((url) =>
    url.split('?')[0] === '/api/me'
      ? { status: 200, body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view'] }) }
      : undefined,
  )
  renderApp('/')
  expect(await screen.findByRole('link', { name: 'Clientes' })).toBeInTheDocument()
})
