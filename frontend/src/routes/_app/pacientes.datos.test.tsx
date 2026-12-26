import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clientDocument, clientFixture, clientsDocument, meDocument, sentDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }

function pathOf(url: string): string {
  return url.split('?')[0] ?? url
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('client form and data, as the verifier checked them', () => {
  it('S13: the birth date label says the exact age, and nothing for a future date', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 24, 10))
    mockApi((url) => {
      if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
      if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument([]) }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/pacientes')
    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    const form = within(await screen.findByRole('dialog', { name: 'Nuevo paciente' }))
    const input = form.getByLabelText(/^Fecha de nacimiento/)
    await user.type(input, '1990-05-14')
    expect(form.getByText('Fecha de nacimiento (36 años)')).toBeInTheDocument()
    await user.clear(input)
    await user.type(input, '1990-12-25')
    expect(form.getByText('Fecha de nacimiento (35 años)')).toBeInTheDocument()
    await user.clear(input)
    await user.type(input, '2030-01-01')
    expect(form.getByText('Fecha de nacimiento')).toBeInTheDocument()
  })

  it('S13/S15: records.view editing a never-asked client sends null; switching Sí→No sends false', async () => {
    const unasked = clientFixture({ id: 5, name: 'Paola Ríos', has_allergies: null, allergies: null, email: null })
    const fetchMock = mockApi((url, init) => {
      if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
      if (pathOf(url) === '/api/clients/5' && init?.method === 'PATCH')
        return { status: 200, body: clientDocument(unasked) }
      if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument([unasked]) }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/pacientes')
    expect(await screen.findByText('Sin preguntar')).toBeInTheDocument()
    expect(screen.getByText('Sin correo')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: /Paola Ríos/ }))
    expect(await screen.findByText('Falta preguntar por alergias')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Editar datos' }))
    let dialog = within(await screen.findByRole('dialog', { name: 'Editar datos personales' }))
    await user.click(dialog.getByRole('button', { name: 'Guardar cambios' }))
    await screen.findByText('Datos actualizados')
    const first = fetchMock.mock.calls.filter(([, init]) => init?.method === 'PATCH')[0]
    const sent = sentDocument(first?.[1]) as { data: { attributes: Record<string, unknown> } }
    expect(sent.data.attributes).toMatchObject({ has_allergies: null, allergies: '', email: '' })

    await user.click(screen.getByRole('button', { name: 'Editar datos' }))
    dialog = within(await screen.findByRole('dialog', { name: 'Editar datos personales' }))
    const question = dialog.getByRole('radiogroup', { name: '¿Tiene alguna alergia?' })
    await user.click(within(question).getByRole('radio', { name: 'Sí' }))
    await user.type(dialog.getByLabelText('A qué'), 'Látex')
    await user.click(within(question).getByRole('radio', { name: 'No' }))
    expect(dialog.queryByLabelText('A qué')).not.toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Guardar cambios' }))
    await vi.waitFor(() => expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'PATCH')).toHaveLength(2))
    const second = fetchMock.mock.calls.filter(([, init]) => init?.method === 'PATCH')[1]
    expect(
      (sentDocument(second?.[1]) as { data: { attributes: Record<string, unknown> } }).data.attributes,
    ).toMatchObject({ has_allergies: false })
  })

  it('S15: the file page shows no allergy alert without records.view even if a document carried one', async () => {
    const leaked = clientFixture({ id: 2, name: 'Lucía Fernández Ortiz', has_allergies: true, allergies: 'Penicilina' })
    mockApi((url) => {
      if (pathOf(url) === '/api/me')
        return { status: 200, body: meDocument({ ...me, role: 'Asistente', permissions: ['clients.view'] }) }
      if (pathOf(url) === '/api/clients/2') return { status: 200, body: clientDocument(leaked) }
      return { status: 403, body: { errors: [] } }
    })
    renderApp('/pacientes/2')
    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    expect(screen.queryByText(/Alergia:/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Penicilina/)).not.toBeInTheDocument()
  })
})
