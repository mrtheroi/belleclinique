import { screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import {
  type InventoryItemFixture,
  inventoryItemDocument,
  inventoryItemsDocument,
  meDocument,
  sentDocument,
  validationErrorDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

const toxin: InventoryItemFixture = {
  id: 1,
  name: 'Toxina botulínica 100 U',
  type: 'injectable',
  unit: 'viales',
  minimum: 4,
  price: null,
  revision: 3,
  stock: 8,
  lots: [
    { id: '11', lot: 'L-2291', expires_on: '2090-03-14', quantity: 2 },
    { id: '12', lot: 'L-2350', expires_on: '2090-10-01', quantity: 6 },
  ],
}
const item = (overrides: Partial<InventoryItemFixture>): InventoryItemFixture => ({
  id: 9,
  name: 'Artículo',
  type: 'cabin',
  unit: 'piezas',
  minimum: 3,
  price: null,
  revision: 0,
  stock: 0,
  lots: [],
  ...overrides,
})
const gloves = item({
  id: 2,
  name: 'Guantes de nitrilo',
  unit: 'cajas',
  stock: 2,
  lots: [{ id: '21', lot: null, expires_on: null, quantity: 2 }],
})
const sunscreen = item({ id: 3, name: 'Protector solar FPS 50', type: 'retail' })
const topical = item({
  id: 4,
  name: 'Anestésico tópico 30 g',
  unit: 'tubos',
  stock: 4,
  lots: [{ id: '41', lot: 'L-0455', expires_on: daysFromNow(20), quantity: 4 }],
})
const items = [topical, gloves, sunscreen, toxin]

type Answer = { status: number; body?: unknown } | undefined

function mockInventory({
  user = {},
  list = () => items,
  save = () => undefined,
}: { user?: object; list?: () => InventoryItemFixture[]; save?: (url: string, init: RequestInit) => Answer } = {}) {
  return mockApi((url, init) => {
    if (url.startsWith('/api/me')) return { status: 200, body: meDocument({ ...me, ...user }) }
    if (init?.method === 'POST' || init?.method === 'PATCH') return save(url, init)
    return url === '/api/inventory-items' ? { status: 200, body: inventoryItemsDocument(list()) } : undefined
  })
}

const sent = (fetchMock: ReturnType<typeof mockApi>) =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'POST' || init?.method === 'PATCH')
    .map(([url, init]) => ({
      url: String(url),
      attributes: (sentDocument(init) as { data: { attributes: Record<string, unknown> } }).data.attributes,
    }))

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent)

async function openMovement(user: UserEvent, name: string) {
  renderApp('/inventario')
  await user.click(await screen.findByRole('button', { name: `Registrar movimiento de ${name}` }))
  return screen.findByRole('dialog', { name: 'Registrar movimiento' })
}

async function choose(user: UserEvent, dialog: HTMLElement, field: string, option: string | RegExp) {
  await user.click(within(dialog).getByRole('combobox', { name: field }))
  await user.click(await screen.findByRole('option', { name: option }))
}

afterEach(() => vi.unstubAllGlobals())

describe('inventory screen', () => {
  it('lists the articles with the columns and states of the design, and every lot there is', async () => {
    mockInventory()
    renderApp('/inventario')

    expect(await screen.findByText('4 artículos, 2 por resurtir')).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Artículo',
      'Tipo',
      'Lote',
      'Caducidad',
      'Existencia',
      'Mínimo',
      'Estado',
      'Acción',
    ])
    const cells = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      )
    expect(cells[0]?.[6]).toBe('Por caducar')
    expect(cells[1]).toEqual([
      'Guantes de nitrilo',
      'Cabina',
      'Sin lote',
      'No aplica',
      '2 cajas',
      '3',
      'Bajo mínimo',
      'Movimiento',
    ])
    expect(cells[2]?.slice(1, 7)).toEqual(['Venta', 'Sin lote', 'No aplica', '0 piezas', '3', 'Agotado'])
    expect(cells[3]?.slice(1, 7)).toEqual([
      'Inyectable',
      'L-2291 (2)L-2350 (6)',
      '14 mar 20901 oct 2090',
      '8 viales',
      '4',
      'Disponible',
    ])
  })

  it('says when a lot has already expired', async () => {
    mockInventory({
      list: () => [{ ...topical, lots: [{ id: '41', lot: 'L-0455', expires_on: '2020-03-14', quantity: 4 }] }],
    })
    renderApp('/inventario')

    expect(await screen.findByText('Caducó el 14 mar 2020')).toBeInTheDocument()
  })

  it('narrows the list to what has to be bought or is about to expire, and by article or lot', async () => {
    mockInventory()
    const user = userEvent.setup()
    renderApp('/inventario')

    await user.click(await screen.findByRole('tab', { name: 'Por resurtir (2)' }))
    expect(names()).toEqual(['Guantes de nitrilo', 'Protector solar FPS 50'])
    await user.click(screen.getByRole('tab', { name: 'Por caducar (1)' }))
    expect(names()).toEqual(['Anestésico tópico 30 g'])
    await user.type(screen.getByRole('searchbox', { name: 'Buscar artículo o lote' }), 'l-2350')
    expect(screen.getByText('No hay artículos con ese filtro.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Todos' }))
    expect(names()).toEqual(['Toxina botulínica 100 U'])
    await user.clear(screen.getByRole('searchbox'))
    await user.type(screen.getByRole('searchbox'), 'topico')
    expect(names()).toEqual(['Anestésico tópico 30 g'])
  })

  it('registers a purchase with its lot', async () => {
    const left = { ...toxin, revision: 4, stock: 14 }
    let list = items
    const fetchMock = mockInventory({
      list: () => list,
      save: () => {
        list = [left]
        return { status: 201, body: inventoryItemDocument(left) }
      },
    })
    const user = userEvent.setup()
    const dialog = await openMovement(user, toxin.name)
    expect(dialog).toHaveTextContent('Toxina botulínica 100 U. Hay 8 viales.')
    await user.clear(within(dialog).getByLabelText('Cantidad'))
    await user.type(within(dialog).getByLabelText('Cantidad'), '6')
    await user.type(within(dialog).getByLabelText('Lote (opcional)'), 'L-2400')
    await user.type(within(dialog).getByLabelText('Caducidad (opcional)'), '2090-12-01')
    await user.click(within(dialog).getByRole('button', { name: 'Registrar entrada' }))

    expect(await screen.findByText('Entrada registrada: 6 viales')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByText('14')).toBeInTheDocument()
    expect(sent(fetchMock)).toEqual([
      {
        url: '/api/inventory-items/1/movements',
        attributes: {
          direction: 'in',
          quantity: 6,
          reason: 'purchase',
          revision: 3,
          lot: 'L-2400',
          expires_on: '2090-12-01',
        },
      },
    ])
  })

  it('takes out of the lot that expires first unless another one is chosen', async () => {
    const fetchMock = mockInventory({
      save: () => ({ status: 422, body: validationErrorDocument({ quantity: 'Solo hay 6 viales.' }) }),
    })
    const user = userEvent.setup()
    const dialog = await openMovement(user, toxin.name)
    await user.click(within(dialog).getByRole('tab', { name: 'Salida' }))
    expect(within(dialog).getByRole('combobox', { name: 'Lote' })).toHaveTextContent('L-2291')
    await choose(user, dialog, 'Lote', /L-2350/)
    await choose(user, dialog, 'Motivo', 'Merma')
    await user.click(within(dialog).getByRole('button', { name: 'Registrar salida' }))

    expect(await within(dialog).findByText('Solo hay 6 viales.')).toBeInTheDocument()
    expect(sent(fetchMock)[0]?.attributes).toEqual({
      direction: 'out',
      quantity: 1,
      reason: 'waste',
      revision: 3,
      lot_id: '12',
    })
  })

  it('proposes to take out an expired lot as expired, and warns not to use it', async () => {
    const fetchMock = mockInventory({
      list: () => [
        {
          ...toxin,
          lots: [
            { id: '10', lot: 'L-0001', expires_on: '2020-03-14', quantity: 2 },
            { id: '12', lot: 'L-2350', expires_on: '2090-10-01', quantity: 6 },
          ],
        },
      ],
    })
    const user = userEvent.setup()
    const dialog = await openMovement(user, toxin.name)
    await user.click(within(dialog).getByRole('tab', { name: 'Salida' }))
    const warning = 'Este lote ya caducó. No lo uses con pacientes.'
    expect(within(dialog).getByText(warning)).toBeInTheDocument()
    expect(within(dialog).getByRole('combobox', { name: 'Motivo' })).toHaveTextContent('Caducado')

    await choose(user, dialog, 'Lote', /L-2350/)
    expect(within(dialog).queryByText(warning)).not.toBeInTheDocument()
    expect(within(dialog).getByRole('combobox', { name: 'Motivo' })).toHaveTextContent('Uso en cabina')
    expect(sent(fetchMock)).toEqual([])
  })

  it('warns that the expiry of an entry has passed', async () => {
    mockInventory()
    const user = userEvent.setup()
    const dialog = await openMovement(user, toxin.name)
    await user.type(within(dialog).getByLabelText('Caducidad (opcional)'), '2020-01-01')

    expect(within(dialog).getByText('Esa fecha ya pasó.')).toBeInTheDocument()
  })

  it('offers no way out of what has run out', async () => {
    mockInventory()
    const dialog = await openMovement(userEvent.setup(), sunscreen.name)

    expect(within(dialog).getByRole('tab', { name: 'Salida' })).toBeDisabled()
  })

  it('repeats a movement whose answer was lost with the same revision, so the server can refuse it', async () => {
    let list = items
    const changed =
      'La existencia cambió mientras registrabas: ahora hay 9 viales. Revísala antes de volver a registrar.'
    const answers: Answer[] = [
      { status: 504 },
      { status: 422, body: validationErrorDocument({ revision: changed }) },
      { status: 504 },
    ]
    const fetchMock = mockInventory({
      list: () => list,
      save: () => {
        list = [{ ...toxin, revision: 4, stock: 9 }]
        return answers.shift()
      },
    })
    const user = userEvent.setup()
    const dialog = await openMovement(user, toxin.name)
    const register = () => user.click(within(dialog).getByRole('button', { name: 'Registrar entrada' }))
    await register()
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument()
    await register()

    expect(await within(dialog).findByText(changed)).toBeInTheDocument()
    await waitFor(() => expect(dialog).toHaveTextContent('Hay 9 viales.'))
    await register()
    await waitFor(() => expect(sent(fetchMock).map(({ attributes }) => attributes['revision'])).toEqual([3, 3, 4]))
  })

  it('adds an article and says what is wrong with it', async () => {
    const answers: Answer[] = [
      { status: 422, body: validationErrorDocument({ name: 'Ya hay un artículo con ese nombre.' }) },
      { status: 201, body: inventoryItemDocument(item({ id: 10, name: 'Gasas estériles' })) },
    ]
    const fetchMock = mockInventory({ save: () => answers.shift() })
    const user = userEvent.setup()
    renderApp('/inventario')
    await user.click(await screen.findByRole('button', { name: 'Nuevo artículo' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo artículo' })
    await user.type(within(dialog).getByLabelText('Nombre'), 'Gasas')
    await choose(user, dialog, 'Tipo', 'Cabina')
    await user.type(within(dialog).getByLabelText('Unidad'), 'paquetes')
    await user.type(within(dialog).getByLabelText('Mínimo'), '5')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar artículo' }))
    expect(await within(dialog).findByText('Ya hay un artículo con ese nombre.')).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText('Nombre'), ' estériles')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar artículo' }))
    expect(await screen.findByText('Gasas estériles se agregó al inventario')).toBeInTheDocument()
    expect(sent(fetchMock)[1]).toEqual({
      url: '/api/inventory-items',
      attributes: { name: 'Gasas estériles', type: 'cabin', unit: 'paquetes', minimum: 5, price: null },
    })
  })

  it('corrects an article from its name', async () => {
    const fetchMock = mockInventory({
      save: () => ({ status: 200, body: inventoryItemDocument({ ...toxin, minimum: 10 }) }),
    })
    const user = userEvent.setup()
    renderApp('/inventario')
    await user.click(await screen.findByRole('button', { name: toxin.name }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar artículo' })
    await user.clear(within(dialog).getByLabelText('Mínimo'))
    await user.type(within(dialog).getByLabelText('Mínimo'), '10')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('Artículo actualizado')).toBeInTheDocument()
    expect(sent(fetchMock)).toEqual([
      {
        url: '/api/inventory-items/1',
        attributes: { name: toxin.name, type: 'injectable', unit: 'viales', minimum: 10, price: null },
      },
    ])
  })

  it('asks the price only of what is sold', async () => {
    const lotion = item({ id: 5, name: 'Crema hidratante', type: 'retail', price: 480 })
    const fetchMock = mockInventory({
      list: () => [lotion],
      save: () => ({ status: 200, body: inventoryItemDocument(lotion) }),
    })
    const user = userEvent.setup()
    renderApp('/inventario')
    const open = async () => {
      await user.click(await screen.findByRole('button', { name: lotion.name }))
      return screen.findByRole('dialog', { name: 'Editar artículo' })
    }
    let dialog = await open()
    const price = within(dialog).getByLabelText('Precio de venta (pesos)')
    expect(price).toHaveValue(480)
    await user.clear(price)
    await user.type(price, '495.5')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(dialog).not.toBeInTheDocument())

    dialog = await open()
    await choose(user, dialog, 'Tipo', 'Cabina')
    expect(within(dialog).queryByLabelText('Precio de venta (pesos)')).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(sent(fetchMock).map(({ attributes }) => attributes['price'])).toEqual([495.5, null]))
  })

  it('only shows the stock to who cannot change it', async () => {
    mockInventory({ user: { role: 'Asistente', permissions: ['inventory.view'] } })
    renderApp('/inventario')

    expect(await screen.findByText('Guantes de nitrilo')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Acción' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nuevo artículo' })).not.toBeInTheDocument()
  })

  it('says so when it cannot be loaded', async () => {
    mockApi((url) =>
      url.startsWith('/api/me')
        ? { status: 200, body: meDocument(me) }
        : url === '/api/inventory-items'
          ? { status: 403 }
          : undefined,
    )
    renderApp('/inventario')

    expect(await screen.findByText('No tienes acceso a esta pantalla.')).toBeInTheDocument()
  })
})
