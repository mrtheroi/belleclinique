import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/lib/api-client'
import { validationErrors } from '@/lib/validation-errors'
import { clientQuery, clientsQuery, registerClient, type NewClient } from '@/modules/clients/clients-api'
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
    const client = await queryFnOf(clientQuery('4'))
    expect(client).toMatchObject({
      id: '4',
      sex: 'female',
      birth_date: '1990-05-14',
      age: 36,
      religion: null,
      has_allergies: false,
    })
  })

  it('create sends a clients document and parses the 201', async () => {
    const fetchMock = mockApi(() => ({ status: 201, body: real('created') }))
    const input: NewClient = {
      name: 'Lucía Fernández',
      sex: 'female',
      phone: '5512345678',
      email: 'l@example.com',
      birth_date: '1990-05-14',
      marital_status: 'single',
      occupation: 'Contadora',
      language: 'Español',
      religion: '',
      address: 'Av. Juárez 1',
      has_allergies: false,
      allergies: '',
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
    expect(errors).toEqual({
      name: 'Escribe nombre y apellido.',
      sex: 'Elige mujer u hombre.',
      phone: 'El teléfono debe tener 10 dígitos.',
      email: 'Revisa el correo, parece incompleto.',
      birth_date: 'La fecha no puede ser futura.',
      marital_status: 'Elige soltero, casado u otro.',
      allergies: 'Escribe a qué tiene alergia.',
    })
  })
})

describe('screens with real documents', () => {
  it('client file renders the real show document and links to the clinical history', async () => {
    mockApi((url) => {
      const path = url.split('?')[0]
      if (path === '/api/me') return { status: 200, body: meDocument(me) }
      if (path === '/api/clients/4') return { status: 200, body: real('show') }
      if (path === '/api/clients/4/clinical-history') return { status: 200, body: { data: null } }
      return undefined
    })
    renderApp('/pacientes/4')
    expect(await screen.findByRole('heading', { name: 'Lucía Fernández' })).toBeInTheDocument()
    expect(screen.getByText('55 1234 5678, l@example.com')).toBeInTheDocument()
    expect(screen.queryByText(/Alergia:/)).not.toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Capturar' })).toHaveAttribute('href', '/pacientes/4/historia')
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
    renderApp('/pacientes')
    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo paciente' })
    await user.click(within(dialog).getByRole('button', { name: 'Guardar paciente' }))
    expect(await within(dialog).findByText('Escribe nombre y apellido.')).toBeInTheDocument()
    expect(within(dialog).getByText('El teléfono debe tener 10 dígitos.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Teléfono')).toHaveAttribute('aria-invalid', 'true')
    expect(within(dialog).queryByText('No pudimos guardar al paciente. Inténtalo de nuevo.')).not.toBeInTheDocument()
  })

  it('menu hides Pacientes from an Asistente without clients.view and shows it with it', async () => {
    mockApi((url) =>
      url.split('?')[0] === '/api/me'
        ? { status: 200, body: meDocument({ ...me, role: 'Asistente', permissions: [] }) }
        : undefined,
    )
    renderApp('/')
    expect(await screen.findByText('Adriana Belmonte')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Pacientes' })).not.toBeInTheDocument()
  })
})

it('menu shows Pacientes once the Asistente has clients.view', async () => {
  mockApi((url) =>
    url.split('?')[0] === '/api/me'
      ? { status: 200, body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view'] }) }
      : undefined,
  )
  renderApp('/')
  expect(await screen.findByRole('link', { name: 'Pacientes' })).toBeInTheDocument()
})
