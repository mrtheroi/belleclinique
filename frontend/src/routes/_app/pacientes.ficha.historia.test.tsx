import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clientDocument, clientFixture, clientsDocument, meDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const admin = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const lucia = clientFixture({ id: 7, name: 'Lucía Fernández', has_allergies: false, allergies: null })
const historyUrl = '/api/clients/7/clinical-history'
const questions = { autoimmune: { answer: 'yes', details: { which: 'Lupus' } }, alcohol: { answer: 'no' } }

function historyDocument(attributes: Record<string, unknown>) {
  return {
    data: { id: '3', type: 'clinical-histories', attributes, links: { self: `http://localhost:8000${historyUrl}` } },
    links: { self: `http://localhost:8000${historyUrl}` },
  }
}

const paused = historyDocument({
  status: 'draft',
  answers: { questions, reason: 'Manchas en las mejillas' },
  signed: false,
  captured_by: null,
  completed_on: null,
})
const captured = historyDocument({
  status: 'complete',
  answers: { questions, reason: 'Manchas en las mejillas' },
  signed: true,
  captured_by: 'Claudia Mena',
  completed_on: '2026-12-24',
})

function api(history: unknown, user: Parameters<typeof meDocument>[0] = admin, client = lucia) {
  return mockApi((url) => {
    const path = url.split('?')[0]
    if (path === '/api/me') return { status: 200, body: meDocument(user) }
    if (path === '/api/clients') return { status: 200, body: clientsDocument([client]) }
    if (path === '/api/clients/7') return { status: 200, body: clientDocument(client) }
    if (path === '/api/clients/7/notes') return { status: 200, body: { data: [], links: { self: '' } } }
    if (path === historyUrl) return { status: 200, body: history }
    return undefined
  })
}

async function historyCard() {
  return within(await screen.findByRole('region', { name: 'Historia clínica' }))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('clinical history on the client file', () => {
  it('S9: invites to capture it before the first visit', async () => {
    api({ data: null })
    renderApp('/pacientes/7')
    const card = await historyCard()
    expect(await card.findByText('Todavía no se captura')).toBeInTheDocument()
    expect(card.getByRole('link', { name: 'Capturar' })).toHaveAttribute('href', '/pacientes/7/historia')
    expect(
      card.getByText(
        'Captúrala antes de su primera atención. Son las secciones del formato en papel y puedes guardar y seguir después.',
      ),
    ).toBeInTheDocument()
  })

  it('S9: a paused history is continued and already summarized', async () => {
    api(paused)
    renderApp('/pacientes/7')
    const card = await historyCard()
    expect(await card.findByText('Captura en pausa')).toBeInTheDocument()
    expect(card.getByRole('link', { name: 'Continuar' })).toBeInTheDocument()
    expect(card.getByText('Manchas en las mejillas')).toBeInTheDocument()
    expect(card.getByText('Pendiente de la médica')).toBeInTheDocument()
  })

  it('S9/S10: a captured history says who captured it, and only records.update can update it', async () => {
    api(captured)
    renderApp('/pacientes/7')
    let card = await historyCard()
    expect(await card.findByText('Capturada por Claudia Mena')).toBeInTheDocument()
    expect(card.getByRole('link', { name: 'Actualizar' })).toBeInTheDocument()

    cleanup()
    vi.unstubAllGlobals()
    api(captured, { ...admin, role: 'Asistente', permissions: ['clients.view', 'records.view', 'records.create'] })
    renderApp('/pacientes/7')
    card = await historyCard()
    expect(await card.findByText('Capturada por Claudia Mena')).toBeInTheDocument()
    expect(card.queryByRole('link', { name: 'Actualizar' })).not.toBeInTheDocument()
  })

  it('S10: a role without clinical records does not see the history', async () => {
    const fetchMock = api(captured, { ...admin, role: 'Asistente', permissions: ['clients.view'] })
    renderApp('/pacientes/7')
    expect(
      await screen.findByText('Tu rol no incluye el expediente clínico. Pide acceso a administración si lo necesitas.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Capturada por Claudia Mena')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('clinical-history'))).toBe(false)
  })

  it('S9: warns the specialist about the flagged answers, after the allergy if there is one', async () => {
    api(captured)
    renderApp('/pacientes/7')
    const warning = (await screen.findByText('Avisa a la especialista antes de atender')).closest('[role="alert"]')
    expect(warning).toHaveTextContent('Enfermedades autoinmunes (Lupus).')

    cleanup()
    vi.unstubAllGlobals()
    api(captured, admin, { ...lucia, has_allergies: true, allergies: 'Penicilina' })
    renderApp('/pacientes/7')
    expect(
      await screen.findByText('Avisa a la especialista antes de atender. También: enfermedades autoinmunes (lupus).'),
    ).toBeInTheDocument()
  })

  it('S9: the personal data dialog continues a paused history and opens the file of a captured one', async () => {
    api(paused)
    const user = userEvent.setup()
    renderApp('/pacientes')
    await user.click(await screen.findByRole('button', { name: /Lucía Fernández/ }))
    let dialog = within(await screen.findByRole('dialog', { name: 'Datos personales' }))
    expect(await dialog.findByRole('link', { name: 'Continuar historia clínica' })).toHaveAttribute(
      'href',
      '/pacientes/7/historia',
    )

    cleanup()
    vi.unstubAllGlobals()
    api(captured)
    renderApp('/pacientes')
    await user.click(await screen.findByRole('button', { name: /Lucía Fernández/ }))
    dialog = within(await screen.findByRole('dialog', { name: 'Datos personales' }))
    expect(await dialog.findByRole('link', { name: 'Abrir expediente' })).toHaveAttribute('href', '/pacientes/7')
    expect(dialog.queryByRole('link', { name: /historia clínica/ })).not.toBeInTheDocument()
  })

  it('S10: «Actualizar» needs both records.update and records.create, as saving does', async () => {
    api(captured, { ...admin, role: 'Asistente', permissions: ['clients.view', 'records.view', 'records.update'] })
    renderApp('/pacientes/7')
    const card = await historyCard()
    expect(await card.findByText('Capturada por Claudia Mena')).toBeInTheDocument()
    expect(card.queryByRole('link', { name: 'Actualizar' })).not.toBeInTheDocument()
  })

  it('S9 (assumed message): says the history could not be loaded, so missing warnings are not mistaken for none', async () => {
    let fails = true
    mockApi((url) => {
      const path = url.split('?')[0]
      if (path === '/api/me') return { status: 200, body: meDocument(admin) }
      if (path === '/api/clients/7') return { status: 200, body: clientDocument(lucia) }
      if (path === '/api/clients/7/notes') return { status: 200, body: { data: [], links: { self: '' } } }
      if (path === historyUrl) return fails ? { status: 500 } : { status: 200, body: captured }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/pacientes/7')
    const card = await historyCard()

    expect(
      await card.findByText('No pudimos cargar la historia clínica ni sus avisos. Inténtalo de nuevo.'),
    ).toBeInTheDocument()
    fails = false
    await user.click(card.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Capturada por Claudia Mena')).toBeInTheDocument()
    expect(screen.getByText('Avisa a la especialista antes de atender')).toBeInTheDocument()
    expect(screen.queryByText(/No pudimos cargar la historia clínica/)).not.toBeInTheDocument()
  })
})
