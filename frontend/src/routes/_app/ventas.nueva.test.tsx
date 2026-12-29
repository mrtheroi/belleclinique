import { screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import {
  cashRegisterDocument,
  clientFixture,
  clientsDocument,
  meDocument,
  type SaleFixture,
  type SaleOptionFixture,
  saleDocument,
  saleOptionsDocument,
  salesDocument,
  sentDocument,
  validationErrorDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'
import { clinicClock } from '@/modules/agenda/agenda-api'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const today = clinicClock(new Date()).date
const filler: SaleOptionFixture = {
  service_id: '3',
  item_id: null,
  name: 'Relleno de labios',
  price: 5800,
  unit: null,
  available: null,
}
const cream: SaleOptionFixture = {
  service_id: null,
  item_id: '7',
  name: 'Crema hidratante',
  price: 480.5,
  unit: 'piezas',
  available: 2,
}
const charged: SaleFixture = {
  id: 47,
  folio: 'V-1047',
  sold_on: today,
  sold_at: '12:20',
  register_id: '5',
  client_name: 'Renata Villalobos',
  payment_method: 'cash',
  subtotal: 6761,
  discount_percent: 10,
  discount: 676.1,
  total: 6084.9,
  lines: [{ name: 'Relleno de labios', price: 5800, quantity: 1, is_product: false }],
  cancellation: null,
}

type Answer = { status: number; body?: unknown } | undefined

function mockNewSale({
  user = {},
  options = () => [filler, cream],
  sales = () => [],
  save = () => undefined,
}: {
  user?: object
  options?: () => SaleOptionFixture[]
  sales?: () => SaleFixture[]
  save?: () => Answer
} = {}) {
  return mockApi((url, init) => {
    if (url.startsWith('/api/me')) return { status: 200, body: meDocument({ ...me, ...user }) }
    if (init?.method === 'POST') return save()
    if (url === '/api/sale-options') return { status: 200, body: saleOptionsDocument(options()) }
    if (url.startsWith('/api/clients?')) {
      return { status: 200, body: clientsDocument([clientFixture({ id: 12, name: 'Renata Villalobos' })]) }
    }
    if (url.startsWith('/api/sales')) return { status: 200, body: salesDocument(sales()) }
    if (url === '/api/cash-registers/current') {
      return {
        status: 200,
        body: cashRegisterDocument({
          id: 5,
          opening_cash: 2000,
          opened_on: today,
          opened_at: '08:55',
          opened_by_name: 'Claudia Mena',
          totals: { card: 0, transfer: 0, cash: 0 },
          expected_cash: 2000,
          closing: null,
        }),
      }
    }
    return undefined
  })
}

const sent = (fetchMock: ReturnType<typeof mockApi>) =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'POST')
    .map(([, init]) => (sentDocument(init) as { data: { attributes: Record<string, unknown> } }).data.attributes)

async function choose(user: UserEvent, field: string, option: string | RegExp) {
  await user.click(await screen.findByRole('combobox', { name: field }))
  await user.click(await screen.findByRole('option', { name: option }))
}

async function choosePatient(user: UserEvent) {
  await user.type(await screen.findByLabelText('Paciente'), 'Renata')
  await user.click(await screen.findByRole('button', { name: /Renata Villalobos/ }))
}

const chargeButton = () => screen.getByRole('button', { name: /^(Cobrar|Registrando)/ })

afterEach(() => vi.unstubAllGlobals())

describe('new sale', () => {
  it('charges services and products with a discount, as in the design', async () => {
    let list: SaleFixture[] = []
    const fetchMock = mockNewSale({
      sales: () => list,
      save: () => {
        list = [charged]
        return { status: 201, body: saleDocument(charged) }
      },
    })
    const user = userEvent.setup()
    renderApp('/ventas')
    expect(await screen.findByText('Agrega un servicio o producto para cobrar.')).toBeInTheDocument()
    expect(chargeButton()).toBeDisabled()

    await choosePatient(user)
    await choose(user, 'Agregar servicio o producto', 'Relleno de labios, $5,800')
    await choose(user, 'Agregar servicio o producto', 'Crema hidratante, $480.50')
    await user.click(screen.getByRole('button', { name: 'Agregar una unidad de Crema hidratante' }))
    expect(screen.getByRole('button', { name: 'Agregar una unidad de Crema hidratante' })).toBeDisabled()
    expect(chargeButton()).toHaveAccessibleName('Cobrar $6,761')
    expect(screen.queryByText('Subtotal')).not.toBeInTheDocument()
    await choose(user, 'Descuento', '10 %')
    await choose(user, 'Forma de pago', 'Efectivo')
    expect(screen.getByText('Subtotal').parentElement).toHaveTextContent('$6,761')
    expect(screen.getByText('-$676.10')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cobrar $6,084.90' }))

    expect(await screen.findByText('Venta cobrada: $6,084.90')).toBeInTheDocument()
    expect(await screen.findByText('V-1047')).toBeInTheDocument()
    expect(screen.getByText('Agrega un servicio o producto para cobrar.')).toBeInTheDocument()
    expect(screen.getByLabelText('Paciente')).toHaveValue('')
    expect(sent(fetchMock)).toEqual([
      {
        key: expect.stringMatching(/^[0-9a-f-]{36}$/),
        client_id: '12',
        payment_method: 'cash',
        discount_percent: 10,
        total: 6084.9,
        lines: [
          { service_id: '3', quantity: 1 },
          { item_id: '7', quantity: 2 },
        ],
      },
    ])
  })

  it('changes and removes what was added', async () => {
    mockNewSale()
    const user = userEvent.setup()
    renderApp('/ventas')
    await choose(user, 'Agregar servicio o producto', /Relleno/)
    await choose(user, 'Agregar servicio o producto', /Relleno/)
    expect(chargeButton()).toHaveAccessibleName('Cobrar $11,600')
    await user.click(screen.getByRole('button', { name: 'Quitar una unidad de Relleno de labios' }))
    expect(chargeButton()).toHaveAccessibleName('Cobrar $5,800')
    expect(screen.getByRole('button', { name: 'Quitar una unidad de Relleno de labios' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Eliminar Relleno de labios' }))
    expect(screen.getByText('Agrega un servicio o producto para cobrar.')).toBeInTheDocument()
  })

  it('says it is searching until the answer for what was typed arrives', async () => {
    const fetchMock = mockNewSale()
    const answer = fetchMock.getMockImplementation()
    const waiting: (() => void)[] = []
    const searches: (string | null)[] = []
    fetchMock.mockImplementation(async (input, init) => {
      const url = new URL(String(input), 'http://localhost')
      if (url.pathname !== '/api/clients') return answer!(input, init)
      const term = url.searchParams.get('filter[search]')
      searches.push(term)
      await new Promise<void>((resolve) => waiting.push(resolve))
      const found = term === 'zz' ? [] : [clientFixture({ id: 12, name: 'Renata Villalobos' })]
      return new Response(JSON.stringify(clientsDocument(found)), { status: 200 })
    })
    const user = userEvent.setup()
    renderApp('/ventas')
    const field = await screen.findByLabelText('Paciente')

    await user.type(field, 'zz')
    expect(await screen.findByText('Buscando…')).toBeInTheDocument()
    await waitFor(() => expect(waiting).toHaveLength(1))
    waiting[0]?.()
    expect(await screen.findByText(/Nadie coincide con “zz”/)).toBeInTheDocument()

    await user.clear(field)
    await user.type(field, 'Renata')
    expect(screen.queryByText(/Nadie coincide/)).not.toBeInTheDocument()
    expect(screen.getByText('Buscando…')).toBeInTheDocument()
    await waitFor(() => expect(waiting).toHaveLength(2))
    waiting[1]?.()
    expect(await screen.findByRole('button', { name: /Renata Villalobos/ })).toBeInTheDocument()
    expect(screen.queryByText('Buscando…')).not.toBeInTheDocument()
    expect(searches).toEqual(['zz', 'Renata'])
  })

  it('says who is missing', async () => {
    mockNewSale({
      save: () => ({ status: 422, body: validationErrorDocument({ client_id: 'Elige un paciente.' }) }),
    })
    const user = userEvent.setup()
    renderApp('/ventas')
    await choose(user, 'Agregar servicio o producto', /Relleno/)
    await user.click(chargeButton())

    expect(await screen.findByText('Elige un paciente.')).toBeInTheDocument()
  })

  it('says what does not reach, until it is corrected', async () => {
    let options = [filler, cream]
    mockNewSale({
      options: () => options,
      save: () => {
        options = [filler, { ...cream, available: 1 }]
        return { status: 422, body: validationErrorDocument({ 'lines/1': 'Solo quedan 1 piezas' }) }
      },
    })
    const user = userEvent.setup()
    renderApp('/ventas')
    await choose(user, 'Agregar servicio o producto', /Relleno/)
    await choose(user, 'Agregar servicio o producto', /Crema/)
    await user.click(screen.getByRole('button', { name: 'Agregar una unidad de Crema hidratante' }))
    await user.click(chargeButton())

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Ya no alcanza la existencia')
    expect(alert).toHaveTextContent('No se cobró nada. Corrige: Crema hidratante.')
    expect(screen.getByText('Solo quedan 1 piezas')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Quitar una unidad de Crema hidratante' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar una unidad de Crema hidratante' })).toBeDisabled()
  })

  it('shows the new total when a price changed, and charges it', async () => {
    let options = [filler]
    const changed = 'Un precio cambió mientras cobrabas: ahora el total es $6,000. Revísalo antes de cobrar.'
    const answers: Answer[] = [
      { status: 422, body: validationErrorDocument({ total: changed }) },
      { status: 201, body: saleDocument({ ...charged, total: 6000 }) },
    ]
    const fetchMock = mockNewSale({
      options: () => options,
      save: () => {
        options = [{ ...filler, price: 6000 }]
        return answers.shift()
      },
    })
    const user = userEvent.setup()
    renderApp('/ventas')
    await choose(user, 'Agregar servicio o producto', /Relleno/)
    await user.click(chargeButton())
    expect(await screen.findByText(changed)).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Cobrar $6,000' }))

    expect(await screen.findByText('Venta cobrada: $6,000')).toBeInTheDocument()
    expect(sent(fetchMock).map((sale) => sale['total'])).toEqual([5800, 6000])
  })

  it('tries again with the same key until it is charged, and a new one for the next sale', async () => {
    const already = 'Esta venta ya se cobró con el folio V-1047. Revísala antes de cobrar otra.'
    const answers: Answer[] = [
      { status: 504 },
      { status: 422, body: validationErrorDocument({ key: already }) },
      { status: 201, body: saleDocument(charged) },
      { status: 504 },
    ]
    const fetchMock = mockNewSale({ save: () => answers.shift() })
    const user = userEvent.setup()
    renderApp('/ventas')
    await choose(user, 'Agregar servicio o producto', /Relleno/)
    await user.click(chargeButton())
    expect(await screen.findByRole('alert')).toHaveTextContent('No sabemos si la venta se cobró.')
    await choose(user, 'Descuento', '5 %')
    await user.click(chargeButton())
    expect(await screen.findByText(already)).toBeInTheDocument()
    await user.click(chargeButton())
    expect(await screen.findByText(/Venta cobrada/)).toBeInTheDocument()
    await choose(user, 'Agregar servicio o producto', /Relleno/)
    await user.click(chargeButton())
    await waitFor(() => expect(sent(fetchMock)).toHaveLength(4))

    const [first, second, third, fourth] = sent(fetchMock).map((sale) => sale['key'])
    expect(second).toBe(first)
    expect(third).not.toBe(first)
    expect(fourth).not.toBe(third)
  })

  it('keeps the sale and its key when the connection is lost for everything', async () => {
    let isDown = false
    const fetchMock = mockNewSale({ save: () => ({ status: 200, body: saleDocument(charged) }) })
    const answer = fetchMock.getMockImplementation()
    fetchMock.mockImplementation(async (input, init) => {
      if (isDown) throw new TypeError('Failed to fetch')
      return answer!(input, init)
    })
    const user = userEvent.setup()
    renderApp('/ventas')
    await choose(user, 'Agregar servicio o producto', /Relleno/)
    isDown = true
    const before = fetchMock.mock.calls.length
    await user.click(chargeButton())
    expect(await screen.findByText(/No sabemos si la venta se cobró/)).toBeInTheDocument()
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(before + 4))
    await new Promise((resolve) => setTimeout(resolve, 50))

    isDown = false
    await user.click(screen.getByRole('button', { name: 'Cobrar $5,800' }))
    expect(await screen.findByText(/Venta cobrada/)).toBeInTheDocument()
    const [first, second] = sent(fetchMock).map((sale) => sale['key'])
    expect(second).toBe(first)
  })

  it('does not say it was charged when it was charged and cancelled meanwhile', async () => {
    const cancellation = { by_name: 'Claudia Mena', on: today, at: '12:30', reason: 'Se repitió' }
    mockNewSale({ save: () => ({ status: 200, body: saleDocument({ ...charged, cancellation }) }) })
    const user = userEvent.setup()
    renderApp('/ventas')
    await choose(user, 'Agregar servicio o producto', /Relleno/)
    await user.click(chargeButton())

    expect(await screen.findByText('La venta V-1047 se cobró, pero ya está cancelada.')).toBeInTheDocument()
    expect(screen.queryByText(/Venta cobrada/)).not.toBeInTheDocument()
  })

  it('says it when the register was closed meanwhile', async () => {
    const closed = 'La caja está cerrada. Ábrela para cobrar.'
    mockNewSale({ save: () => ({ status: 422, body: validationErrorDocument({ register: closed }) }) })
    const user = userEvent.setup()
    renderApp('/ventas')
    await choose(user, 'Agregar servicio o producto', /Relleno/)
    await user.click(chargeButton())

    expect(await screen.findByText(closed)).toBeInTheDocument()
  })

  it('offers again what a cancelled sale returned', async () => {
    const inThisRegister = { ...charged, register_id: '5' }
    let options = [filler]
    mockNewSale({
      options: () => options,
      sales: () => [inThisRegister],
      save: () => {
        options = [filler, cream]
        return { status: 200, body: saleDocument(inThisRegister) }
      },
    })
    const user = userEvent.setup()
    renderApp('/ventas')
    await user.click(await screen.findByRole('button', { name: 'Cancelar venta V-1047' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Motivo'), 'Se repitió')
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar venta' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await choose(user, 'Agregar servicio o producto', /Crema hidratante/)
    expect(chargeButton()).toHaveAccessibleName('Cobrar $480.50')
  })

  it('locks everything while it is being charged', async () => {
    let answer: (response: Response) => void = () => undefined
    const fetchMock = mockNewSale()
    const user = userEvent.setup()
    renderApp('/ventas')
    await choose(user, 'Agregar servicio o producto', /Relleno/)
    fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => (answer = resolve)))
    await user.click(chargeButton())

    expect(await screen.findByRole('button', { name: 'Registrando la venta' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Eliminar Relleno de labios' })).toBeDisabled()
    expect(screen.getByRole('combobox', { name: 'Descuento' })).toBeDisabled()
    answer(new Response(JSON.stringify(saleDocument(charged)), { status: 201 }))
    expect(await screen.findByText('Venta cobrada: $6,084.90')).toBeInTheDocument()
  })

  it('is not offered to who can only see', async () => {
    const fetchMock = mockNewSale({ user: { role: 'Asistente', permissions: ['sales.view'] } })
    renderApp('/ventas')

    expect(await screen.findByText(/Todavía no hay ventas hoy/)).toBeInTheDocument()
    expect(within(document.body).queryByText('Nueva venta')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.map(([url]) => String(url))).not.toContain('/api/sale-options')
  })
})
