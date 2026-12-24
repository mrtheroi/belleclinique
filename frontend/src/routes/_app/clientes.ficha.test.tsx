import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clientDocument, clientFixture, clientsDocument, meDocument } from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const lucia = clientFixture({
  id: 2,
  name: 'Lucía Fernández Ortiz',
  birth_date: '1990-05-14',
  age: 36,
  marital_status: 'married',
  occupation: 'Contadora',
  language: 'Español',
  religion: 'Católica',
  address: 'Av. Juárez 120, Col. Centro',
  allergies: 'Penicilina',
  phone: '5512345678',
  email: 'lucia@example.com',
  registered_on: '2026-12-23',
})

function pathOf(url: string): string {
  return url.split('?')[0] ?? url
}

function mockClientApi(client = lucia) {
  return mockApi((url) => {
    if (pathOf(url) === '/api/me') return { status: 200, body: meDocument(me) }
    if (pathOf(url) === '/api/clients') return { status: 200, body: clientsDocument([client]) }
    if (pathOf(url) === `/api/clients/${client.id}`) return { status: 200, body: clientDocument(client) }
    return undefined
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('client file', () => {
  it('opens from the clients list and shows the personal data with the age', async () => {
    mockClientApi()
    const user = userEvent.setup()
    renderApp('/clientes')

    await user.click(await screen.findByRole('link', { name: /Lucía Fernández Ortiz/ }))

    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    const data = screen.getByRole('region', { name: 'Datos personales' })
    const rows = within(data)
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent])
    expect(rows).toEqual([
      ['Edad', '36 años (14/05/1990)'],
      ['Estado civil', 'Casado(a)'],
      ['Profesión', 'Contadora'],
      ['Lengua', 'Español'],
      ['Religión', 'Católica'],
      ['Domicilio', 'Av. Juárez 120, Col. Centro'],
      ['Alergias', 'Penicilina'],
      ['Teléfono', '55 1234 5678'],
      ['Correo', 'lucia@example.com'],
      ['Fecha de registro', '23/12/2026'],
    ])
  })

  it('warns about the allergies at the top of the file', async () => {
    mockClientApi()
    renderApp('/clientes/2')

    expect(await screen.findByText('Alergia: Penicilina')).toBeInTheDocument()
  })

  it('shows no allergy warning when she has none', async () => {
    mockClientApi({ ...lucia, allergies: 'Ninguna' })
    renderApp('/clientes/2')

    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    expect(screen.queryByText(/^Alergia:/)).not.toBeInTheDocument()
  })

  it('leads to the clinical history from the file', async () => {
    mockClientApi()
    const user = userEvent.setup()
    renderApp('/clientes/2')

    await user.click(await screen.findByRole('link', { name: 'Llenar historia clínica' }))

    expect(await screen.findByRole('heading', { name: 'Historia clínica' })).toBeInTheDocument()
    expect(screen.getByText('Lucía Fernández Ortiz')).toBeInTheDocument()
  })

  it('lays the file out as in the design: header, tabs and the clinical history card', async () => {
    mockClientApi()
    const user = userEvent.setup()
    renderApp('/clientes/2')

    expect(await screen.findByRole('heading', { name: 'Lucía Fernández Ortiz' })).toBeInTheDocument()
    expect(screen.getByText('55 1234 5678, lucia@example.com')).toBeInTheDocument()
    expect(screen.getAllByText('LF').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Ficha',
      'Sesiones',
      'Fotos',
      'Consentimientos',
    ])
    expect(screen.getByRole('tab', { name: 'Ficha' })).toHaveAttribute('aria-selected', 'true')

    const history = screen.getByRole('region', { name: 'Historia clínica' })
    expect(within(history).getByText('Todavía no se captura')).toBeInTheDocument()
    expect(within(history).getByRole('link', { name: 'Llenar historia clínica' })).toHaveAttribute(
      'href',
      '/clientes/2/historia',
    )
    expect(screen.getByRole('region', { name: 'Datos personales' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Sesiones' }))
    expect(await screen.findByText('Todavía no hay sesiones registradas.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Fotos' }))
    expect(await screen.findByText('Todavía no hay fotos.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Consentimientos' }))
    expect(await screen.findByText('Todavía no hay consentimientos firmados.')).toBeInTheDocument()
  })
})
