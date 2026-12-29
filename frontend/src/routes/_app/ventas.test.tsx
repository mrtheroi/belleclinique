import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  type CashRegisterFixture,
  cashRegisterDocument,
  meDocument,
  type SaleFixture,
  saleDocument,
  salesDocument,
  sentDocument,
  validationErrorDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'
import { clinicClock } from '@/modules/agenda/agenda-api'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const today = clinicClock(new Date()).date

const register: CashRegisterFixture = {
  id: 5,
  opening_cash: 2000,
  opened_on: today,
  opened_at: '08:55',
  opened_by_name: 'Claudia Mena',
  totals: { card: 950, transfer: 1680.5, cash: 0 },
  expected_cash: 2000,
  closing: null,
}
const sale = (overrides: Partial<SaleFixture>): SaleFixture => ({
  id: 42,
  folio: 'V-1042',
  sold_on: today,
  sold_at: '10:04',
  register_id: '5',
  client_name: 'Fernanda Ruiz',
  payment_method: 'card',
  subtotal: 950,
  discount_percent: 0,
  discount: 0,
  total: 950,
  lines: [{ name: 'Limpieza facial profunda', price: 950, quantity: 1, is_product: false }],
  cancellation: null,
  ...overrides,
})
const withProducts = sale({
  id: 46,
  folio: 'V-1046',
  sold_at: '11:08',
  client_name: 'Ximena Soto',
  payment_method: 'transfer',
  total: 1680.5,
  lines: [
    { name: 'Hidratación facial', price: 1200, quantity: 1, is_product: false },
    { name: 'Crema hidratante', price: 160, quantity: 2, is_product: true },
    { name: 'Protector solar', price: 160.5, quantity: 1, is_product: true },
  ],
})
const cancelled = sale({
  id: 41,
  folio: 'V-1041',
  client_name: 'Sofía Herrera',
  total: 500,
  cancellation: { by_name: 'Claudia Mena', on: today, at: '09:30', reason: 'Se cobró dos veces' },
})

type Answer = { status: number; body?: unknown } | undefined

function mockSales({
  user = {},
  current = () => register,
  sales = () => [withProducts, sale({}), cancelled],
  save = () => undefined,
}: {
  user?: object
  current?: () => CashRegisterFixture | null
  sales?: () => SaleFixture[]
  save?: (url: string) => Answer
} = {}) {
  return mockApi((url, init) => {
    if (url.startsWith('/api/me')) return { status: 200, body: meDocument({ ...me, ...user }) }
    if (init?.method === 'POST') return save(url)
    if (url === '/api/cash-registers/current') return { status: 200, body: cashRegisterDocument(current()) }
    if (url === `/api/sales?filter%5Bdate%5D=${today}`) return { status: 200, body: salesDocument(sales()) }
    return undefined
  })
}

const sent = (fetchMock: ReturnType<typeof mockApi>) =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'POST')
    .map(([url, init]) => ({
      url: String(url),
      attributes: (sentDocument(init) as { data: { attributes: unknown } }).data.attributes,
    }))

afterEach(() => vi.unstubAllGlobals())

describe('sales screen', () => {
  it('lists the sales of the day as in the design, without counting the cancelled ones', async () => {
    mockSales()
    renderApp('/ventas')

    expect(
      await screen.findByText('Caja abierta a las 8:55 por Claudia Mena, fondo de $2,000'),
    ).toBeInTheDocument()
    const rows = (await screen.findAllByRole('row')).map((row) =>
      Array.from((row as HTMLTableRowElement).cells).map((cell) => cell.textContent),
    )
    expect(rows[0]).toEqual(['Folio', 'Paciente', 'Pago', 'Total'])
    expect(rows[1]).toEqual([
      'V-104611:08',
      'Ximena SotoHidratación facial, Crema hidratante (2), Protector solar',
      'Transferencia',
      '$1,680.50Cancelar venta',
    ])
    expect(rows[2]?.[2]).toBe('Tarjeta')
    expect(rows[3]?.[1]).toBe(
      'Sofía HerreraCanceladaLimpieza facial profundaCanceló Claudia Mena a las 9:30. Motivo: Se cobró dos veces',
    )
    expect(within(screen.getAllByRole('row')[3] as HTMLElement).queryByRole('button')).not.toBeInTheDocument()
    expect(rows[4]).toEqual(['Total del día', '$2,630.50'])
  })

  it('says what will appear when nothing has been sold', async () => {
    mockSales({ sales: () => [] })
    renderApp('/ventas')

    expect(
      await screen.findByText('Todavía no hay ventas hoy. La primera que cobres aparecerá aquí.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Total del día')).not.toBeInTheDocument()
  })

  it('says the day when the register was left open the day before', async () => {
    mockSales({ current: () => ({ ...register, opened_on: '2026-03-14' }) })
    renderApp('/ventas')

    expect(
      await screen.findByText('Caja abierta el 14 mar 2026 a las 8:55 por Claudia Mena, fondo de $2,000'),
    ).toBeInTheDocument()
  })

  it('opens the register with its starting cash', async () => {
    let current: CashRegisterFixture | null = null
    const answers: Answer[] = [
      { status: 422, body: validationErrorDocument({ opening_cash: 'Escribe el fondo inicial. Puede ser 0.' }) },
      { status: 201, body: cashRegisterDocument({ ...register, opening_cash: 1500.5 }) },
    ]
    const fetchMock = mockSales({
      current: () => current,
      save: () => {
        const answer = answers.shift()
        if (answer?.status === 201) current = { ...register, opening_cash: 1500.5 }
        return answer
      },
    })
    const user = userEvent.setup()
    renderApp('/ventas')
    expect(await screen.findByText('Caja cerrada')).toBeInTheDocument()
    expect(screen.getByText('Para cobrar, primero ábrela con el efectivo que tengas de fondo.')).toBeInTheDocument()
    expect(await screen.findByText('V-1042')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Abrir caja' }))
    const dialog = await screen.findByRole('dialog', { name: 'Abrir caja' })
    const open = () => user.click(within(dialog).getByRole('button', { name: 'Abrir caja' }))
    await open()
    expect(await within(dialog).findByText('Escribe el fondo inicial. Puede ser 0.')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('Fondo inicial (pesos)'), '1500.5')
    await open()

    expect(await screen.findByText('Caja abierta con $1,500.50')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      await screen.findByText('Caja abierta a las 8:55 por Claudia Mena, fondo de $1,500.50'),
    ).toBeInTheDocument()
    expect(sent(fetchMock)).toEqual([
      { url: '/api/cash-registers', attributes: { opening_cash: null } },
      { url: '/api/cash-registers', attributes: { opening_cash: 1500.5 } },
    ])
  })

  it('shows the register someone else opened meanwhile', async () => {
    let current: CashRegisterFixture | null = null
    mockSales({
      current: () => current,
      save: () => {
        current = register
        return { status: 422, body: validationErrorDocument({ register: 'La caja ya está abierta.' }) }
      },
    })
    const user = userEvent.setup()
    renderApp('/ventas')
    await user.click(await screen.findByRole('button', { name: 'Abrir caja' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Fondo inicial (pesos)'), '10')
    await user.click(within(dialog).getByRole('button', { name: 'Abrir caja' }))

    expect(await screen.findByText('La caja ya está abierta.')).toBeInTheDocument()
    expect(await screen.findByText(/Caja abierta a las 8:55/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('does not offer to open to who can only see', async () => {
    mockSales({ user: { role: 'Asistente', permissions: ['sales.view'] }, current: () => null })
    renderApp('/ventas')
    expect(
      await screen.findByText('No se puede cobrar hasta que alguien con permiso la abra.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abrir caja' })).not.toBeInTheDocument()
  })

  it('does not offer to cancel to who can only see', async () => {
    mockSales({ user: { role: 'Asistente', permissions: ['sales.view'] } })
    renderApp('/ventas')
    expect(await screen.findByText('V-1042')).toBeInTheDocument()
    expect(await screen.findByText(/Caja abierta a las/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Cancelar venta/ })).not.toBeInTheDocument()
  })

  it('does not cancel what was charged in a register already closed', async () => {
    mockSales({ sales: () => [sale({ register_id: '4' })] })
    renderApp('/ventas')

    expect(await screen.findByText('V-1042')).toBeInTheDocument()
    expect(await screen.findByText(/Caja abierta a las/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Cancelar venta/ })).not.toBeInTheDocument()
  })

  it('cancels a sale with its reason', async () => {
    const after = {
      ...withProducts,
      cancellation: { by_name: 'Adriana Belmonte', on: today, at: '12:20', reason: 'Se equivocó de paciente' },
    }
    let list = [withProducts]
    const answers: Answer[] = [
      { status: 422, body: validationErrorDocument({ reason: 'Escribe el motivo.' }) },
      { status: 422, body: validationErrorDocument({ register: 'La caja en la que se cobró ya está cerrada.' }) },
      { status: 200, body: saleDocument(after) },
    ]
    const fetchMock = mockSales({
      sales: () => list,
      save: () => {
        const answer = answers.shift()
        if (answer?.status === 200) list = [after]
        return answer
      },
    })
    const user = userEvent.setup()
    renderApp('/ventas')
    await user.click(await screen.findByRole('button', { name: 'Cancelar venta V-1046' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cancelar venta' })
    expect(dialog).toHaveTextContent('V-1046, Ximena Soto, $1,680.50')
    expect(dialog).toHaveTextContent(
      'Los productos vuelven al inventario: Crema hidratante (2) y Protector solar (1).',
    )
    const confirm = () => user.click(within(dialog).getByRole('button', { name: 'Cancelar venta' }))
    await confirm()
    expect(await within(dialog).findByText('Escribe el motivo.')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('Motivo'), 'Se equivocó de paciente')
    await confirm()
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('La caja en la que se cobró ya está cerrada.')
    await confirm()

    expect(await screen.findByText('Venta V-1046 cancelada')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText(/Motivo: Se equivocó de paciente/)).toBeInTheDocument()
    expect(sent(fetchMock).at(-1)).toEqual({
      url: '/api/sales/46/cancellation',
      attributes: { reason: 'Se equivocó de paciente' },
    })
  })

  it('does not speak of the inventory when no product was sold', async () => {
    mockSales({ sales: () => [sale({})] })
    const user = userEvent.setup()
    renderApp('/ventas')
    await user.click(await screen.findByRole('button', { name: 'Cancelar venta V-1042' }))

    expect(await screen.findByRole('dialog')).not.toHaveTextContent('inventario')
  })

  it('says so when it cannot be loaded', async () => {
    mockApi((url) =>
      url.startsWith('/api/me')
        ? { status: 200, body: meDocument(me) }
        : url.startsWith('/api/sales') || url.startsWith('/api/cash')
          ? { status: 403 }
          : undefined,
    )
    renderApp('/ventas')

    expect(await screen.findByText('No tienes acceso a esta pantalla.')).toBeInTheDocument()
  })
})
