import { onlineManager } from '@tanstack/react-query'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import {
  appointmentsDocument,
  clientDocument,
  clientFixture,
  meDocument,
  sentDocument,
  validationErrorDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

const DRAWING = 'data:image/png;base64,FIRMA'
const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const assistant = (...permissions: string[]) => ({
  ...me,
  role: 'Asistente' as const,
  permissions: ['clients.view', 'records.view', ...permissions],
})

type Consent = { id: string; kind: 'procedure' | 'photos' | 'product'; title: string; signed_on: string }
const photos: Consent = { id: '3', kind: 'photos', title: 'Toma y uso de fotografías', signed_on: '2026-07-18' }
const toxin: Consent = { id: '5', kind: 'procedure', title: 'Procedimiento: Toxina botulínica', signed_on: '2026-10-06' }

const resource = ({ id, ...attributes }: Consent, open = false) => ({
  id,
  type: 'consents',
  attributes: {
    ...attributes,
    captured_by_name: 'Adriana Belmonte',
    ...(open ? { text: 'Consentimiento informado\n\nAutorizo el procedimiento.', signature: DRAWING } : {}),
  },
})

type Answer = { status: number; body?: unknown } | undefined

function mockConsents({
  consents = [toxin, photos],
  user = me,
  list,
  open,
  preview,
  sign,
}: {
  consents?: Consent[]
  user?: Parameters<typeof meDocument>[0]
  list?: () => Answer
  open?: () => Answer
  preview?: () => Answer
  sign?: () => Answer
} = {}) {
  const stored = [...consents]
  return mockApi((url, init) => {
    const path = url.split('?')[0] ?? url
    if (path === '/api/me') return { status: 200, body: meDocument(user) }
    if (path === '/api/appointments') return { status: 200, body: appointmentsDocument([]) }
    if (path === '/api/clients/2') return { status: 200, body: clientDocument(clientFixture({ id: 2, name: 'Lucía Fernández' })) }
    if (path === '/api/clients/2/notes') return { status: 200, body: { data: [] } }
    if (path === '/api/clients/2/clinical-history') return { status: 200, body: { data: null } }
    if (path === '/api/clients/2/consents/preview') {
      return (
        preview?.() ?? {
          status: 200,
          body: {
            data: {
              id: 'abc',
              type: 'consent-previews',
              attributes: { title: 'Consentimiento', text: 'Consentimiento informado\n\nTexto por leer.', text_hash: 'abc' },
            },
          },
        }
      )
    }
    if (path === '/api/clients/2/consents' && init?.method === 'POST') {
      const refused = sign?.()
      if (refused !== undefined) return refused
      const { attributes } = (sentDocument(init) as { data: { attributes: { kind: Consent['kind']; procedure?: string } } }).data
      const consent: Consent = {
        id: '9',
        kind: attributes.kind,
        title: attributes.kind === 'photos' ? photos.title : `Procedimiento: ${attributes.procedure}`,
        signed_on: '2026-12-22',
      }
      stored.unshift(consent)
      return { status: 201, body: { data: resource(consent, true) } }
    }
    if (path === '/api/clients/2/consents') {
      return list?.() ?? { status: 200, body: { data: stored.map((consent) => resource(consent)) } }
    }
    const opened = stored.find(({ id }) => path === `/api/clients/2/consents/${id}`)
    return opened && (open?.() ?? { status: 200, body: { data: resource(opened, true) } })
  })
}

async function openTab(user: UserEvent) {
  renderApp('/pacientes/2')
  await user.click(await screen.findByRole('tab', { name: 'Consentimientos' }))
}

const rows = async () =>
  within(await screen.findByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    )

function draw(dialog: HTMLElement) {
  const pad = within(dialog).getByLabelText('Área de firma')
  fireEvent.pointerDown(pad, { pointerId: 1, clientX: 10, clientY: 10 })
  fireEvent.pointerMove(pad, { pointerId: 1, clientX: 60, clientY: 40 })
  fireEvent.pointerUp(pad, { pointerId: 1 })
}

/** Opens a new procedure consent and reads its text. */
async function readProcedure(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: 'Nuevo consentimiento' }))
  const dialog = await screen.findByRole('dialog', { name: 'Nuevo consentimiento' })
  await user.click(within(dialog).getByRole('radio', { name: 'Procedimiento' }))
  await user.type(within(dialog).getByLabelText('Procedimiento por realizar'), 'Peeling químico')
  await user.click(within(dialog).getByRole('button', { name: 'Leer consentimiento' }))
  await within(dialog).findByText('Texto por leer.')
  return dialog
}

const CONFIRMATION = 'El paciente leyó el consentimiento y firma libre y voluntariamente.'

beforeEach(() => {
  HTMLCanvasElement.prototype.setPointerCapture = () => {}
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {},
    clearRect: () => {},
  } as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(DRAWING)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('consents of a patient', () => {
  it('lists the signed ones as in the design', async () => {
    mockConsents({ user: assistant() })
    await openTab(userEvent.setup())

    expect(await rows()).toEqual([
      ['Procedimiento: Toxina botulínica', 'Firmado', '6 oct 2026', 'Ver'],
      ['Toma y uso de fotografías', 'Firmado', '18 jul 2026', 'Ver'],
    ])
    expect(screen.queryByRole('button', { name: 'Nuevo consentimiento' })).not.toBeInTheDocument()
  })

  it('says the photographs one is still to be signed, offering it only to whoever may sign', async () => {
    mockConsents({ consents: [toxin] })
    await openTab(userEvent.setup())

    expect(await rows()).toEqual([
      ['Toma y uso de fotografías', 'Por firmar', 'Pendiente', 'Registrar firma'],
      ['Procedimiento: Toxina botulínica', 'Firmado', '6 oct 2026', 'Ver'],
    ])
  })

  it('does not offer to sign the photographs one without permission', async () => {
    mockConsents({ consents: [], user: assistant() })
    await openTab(userEvent.setup())

    expect(await rows()).toEqual([['Toma y uso de fotografías', 'Por firmar', 'Pendiente', '']])
  })

  it('opens a signed one with its text and its signature', async () => {
    mockConsents()
    const user = userEvent.setup()
    await openTab(user)
    const row = (await screen.findByRole('cell', { name: toxin.title })).closest('tr')!
    await user.click(within(row).getByRole('button', { name: 'Ver' }))

    const dialog = await screen.findByRole('dialog', { name: toxin.title })
    expect(await within(dialog).findByText('Autorizo el procedimiento.')).toBeInTheDocument()
    expect(within(dialog).getByRole('img', { name: 'Firma del paciente' })).toHaveAttribute('src', DRAWING)
    expect(within(dialog).getByText('Firmado el 6 oct 2026. Lo registró Adriana Belmonte.')).toBeInTheDocument()
  })

  it('says when a signed one could not be opened, and lets it be asked again', async () => {
    let fails = true
    mockConsents({ consents: [photos], open: () => (fails ? { status: 500 } : undefined) })
    const user = userEvent.setup()
    await openTab(user)
    await user.click(await screen.findByRole('button', { name: 'Ver' }))

    const dialog = await screen.findByRole('dialog', { name: photos.title })
    expect(await within(dialog).findByText('No pudimos cargar el consentimiento.')).toBeInTheDocument()
    fails = false
    await user.click(within(dialog).getByRole('button', { name: 'Reintentar' }))
    expect(await within(dialog).findByRole('img', { name: 'Firma del paciente' })).toBeInTheDocument()
  })

  it('is read first, and signed only once it is drawn and confirmed', async () => {
    const fetchMock = mockConsents()
    const user = userEvent.setup()
    await openTab(user)
    const dialog = await readProcedure(user)

    const sign = within(dialog).getByRole('button', { name: 'Firmar consentimiento' })
    expect(sign).toBeDisabled()
    draw(dialog)
    expect(sign).toBeDisabled()
    await user.click(within(dialog).getByRole('checkbox', { name: CONFIRMATION }))
    await user.click(sign)

    expect(await screen.findByText('Consentimiento firmado')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('cell', { name: 'Procedimiento: Peeling químico' })).toBeInTheDocument()
    const sent = fetchMock.mock.calls.find(([url, init]) => url === '/api/clients/2/consents' && init?.method === 'POST')
    expect(sentDocument(sent?.[1])).toEqual({
      data: {
        type: 'consents',
        attributes: { kind: 'procedure', procedure: 'Peeling químico', text_hash: 'abc', signature: DRAWING, confirmed: true },
      },
    })
  })

  it('asks what the patient authorizes in the photographs one, straight from its row', async () => {
    const fetchMock = mockConsents({ consents: [] })
    const user = userEvent.setup()
    await openTab(user)
    await user.click(await screen.findByRole('button', { name: 'Registrar firma' }))
    const dialog = await screen.findByRole('dialog', { name: 'Toma y uso de fotografías' })
    await user.click(within(dialog).getByRole('radio', { name: 'Solo fines clínicos y de expediente' }))
    await user.click(within(dialog).getByRole('radio', { name: 'No, se debe cubrir o difuminar' }))
    await user.click(within(dialog).getByRole('button', { name: 'Leer consentimiento' }))
    await within(dialog).findByText('Texto por leer.')

    const sent = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/preview'))
    expect(sentDocument(sent?.[1])).toEqual({
      data: { type: 'consent-previews', attributes: { kind: 'photos', use: 'clinical', face: 'hidden' } },
    })
  })

  it('asks for the treatment, the product and the zone in the product one', async () => {
    const fetchMock = mockConsents()
    const user = userEvent.setup()
    await openTab(user)
    await user.click(await screen.findByRole('button', { name: 'Nuevo consentimiento' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo consentimiento' })
    await user.click(within(dialog).getByRole('radio', { name: 'Colocación de producto' }))
    await user.type(within(dialog).getByLabelText('Tratamiento'), 'Relleno de labios')
    await user.type(within(dialog).getByLabelText('Producto'), 'Ácido hialurónico')
    await user.type(within(dialog).getByLabelText('Zona a tratar'), 'Labios')
    await user.click(within(dialog).getByRole('button', { name: 'Leer consentimiento' }))
    await within(dialog).findByText('Texto por leer.')

    const sent = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/preview'))
    expect(sentDocument(sent?.[1])).toEqual({
      data: {
        type: 'consent-previews',
        attributes: { kind: 'product', treatment: 'Relleno de labios', product: 'Ácido hialurónico', zones: 'Labios' },
      },
    })
  })

  it('goes back to correct the data, asking for the signature again', async () => {
    mockConsents()
    const user = userEvent.setup()
    await openTab(user)
    const dialog = await readProcedure(user)
    draw(dialog)
    await user.click(within(dialog).getByRole('checkbox', { name: CONFIRMATION }))
    await user.click(within(dialog).getByRole('button', { name: 'Corregir datos' }))

    expect(within(dialog).getByLabelText('Procedimiento por realizar')).toHaveValue('Peeling químico')
    await user.click(within(dialog).getByRole('button', { name: 'Leer consentimiento' }))
    await within(dialog).findByText('Texto por leer.')
    expect(within(dialog).getByRole('checkbox', { name: CONFIRMATION })).not.toBeChecked()
    expect(within(dialog).getByRole('button', { name: 'Firmar consentimiento' })).toBeDisabled()
  })

  it('shows what is missing on its field, and what keeps it from being offered', async () => {
    let answer: Answer = { status: 422, body: validationErrorDocument({ procedure: 'Escribe el procedimiento.' }) }
    mockConsents({ preview: () => answer })
    const user = userEvent.setup()
    await openTab(user)
    await user.click(await screen.findByRole('button', { name: 'Nuevo consentimiento' }))
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo consentimiento' })
    await user.click(within(dialog).getByRole('button', { name: 'Leer consentimiento' }))
    expect(await within(dialog).findByText('Escribe el procedimiento.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Procedimiento por realizar')).toBeInvalid()

    const unknown = 'Falta configurar el nombre y la cédula de la médica responsable.'
    answer = { status: 422, body: validationErrorDocument({ kind: unknown }) }
    await user.click(within(dialog).getByRole('button', { name: 'Leer consentimiento' }))
    expect(await within(dialog).findByText(unknown)).toBeInTheDocument()

    answer = { status: 500 }
    await user.click(within(dialog).getByRole('button', { name: 'Leer consentimiento' }))
    expect(await within(dialog).findByText('No pudimos preparar el consentimiento. Inténtalo de nuevo.')).toBeInTheDocument()
  })

  it('keeps the signature when it could not be saved, and says why', async () => {
    let answer: Answer = { status: 500 }
    mockConsents({ sign: () => answer })
    const user = userEvent.setup()
    await openTab(user)
    const dialog = await readProcedure(user)
    draw(dialog)
    await user.click(within(dialog).getByRole('checkbox', { name: CONFIRMATION }))
    await user.click(within(dialog).getByRole('button', { name: 'Firmar consentimiento' }))
    expect(await within(dialog).findByText('No pudimos guardar el consentimiento. Inténtalo de nuevo.')).toBeInTheDocument()

    const changed = 'El texto cambió desde que se leyó. Vuelve a leerlo antes de firmar.'
    answer = { status: 422, body: validationErrorDocument({ text_hash: changed }) }
    await user.click(within(dialog).getByRole('button', { name: 'Firmar consentimiento' }))
    expect(await within(dialog).findByText(changed)).toBeInTheDocument()

    answer = undefined
    await user.click(within(dialog).getByRole('button', { name: 'Firmar consentimiento' }))
    expect(await screen.findByText('Consentimiento firmado')).toBeInTheDocument()
  })

  it('asks for the list again when the answer is lost, as it may have been saved', async () => {
    let list: Consent[] = [photos]
    mockConsents({
      list: () => ({ status: 200, body: { data: list.map((consent) => resource(consent)) } }),
      sign: () => {
        list = [toxin, photos]
        return { status: 500 }
      },
    })
    const user = userEvent.setup()
    await openTab(user)
    const dialog = await readProcedure(user)
    draw(dialog)
    await user.click(within(dialog).getByRole('checkbox', { name: CONFIRMATION }))
    await user.click(within(dialog).getByRole('button', { name: 'Firmar consentimiento' }))
    await within(dialog).findByText('No pudimos guardar el consentimiento. Inténtalo de nuevo.')
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))

    expect(await screen.findByRole('cell', { name: toxin.title })).toBeInTheDocument()
  })

  it('says so and keeps the signature when the connection is lost, instead of waiting without a word', async () => {
    const respond = mockConsents().getMockImplementation()!
    const user = userEvent.setup()
    await openTab(user)
    const dialog = await readProcedure(user)
    draw(dialog)
    await user.click(within(dialog).getByRole('checkbox', { name: CONFIRMATION }))
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'))
    onlineManager.setOnline(false)
    try {
      await user.click(within(dialog).getByRole('button', { name: 'Firmar consentimiento' }))
      expect(await within(dialog).findByText('No pudimos guardar el consentimiento. Inténtalo de nuevo.')).toBeInTheDocument()
    } finally {
      onlineManager.setOnline(true)
    }

    vi.mocked(fetch).mockImplementation(respond)
    await user.click(within(dialog).getByRole('button', { name: 'Firmar consentimiento' }))
    expect(await screen.findByText('Consentimiento firmado')).toBeInTheDocument()
  })

  it('does not lose the signature by pressing Escape', async () => {
    mockConsents()
    const user = userEvent.setup()
    await openTab(user)
    const dialog = await readProcedure(user)
    draw(dialog)
    await user.keyboard('{Escape}')

    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('stays open while it is being signed, and does not close by touching outside', async () => {
    let release: () => void = () => {}
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    const respond = mockConsents().getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (input === '/api/clients/2/consents' && init?.method === 'POST') await pending
      return respond(input, init)
    })
    const user = userEvent.setup({ pointerEventsCheck: 0 })
    await openTab(user)
    const dialog = await readProcedure(user)
    await user.click(document.querySelector('[data-slot="dialog-overlay"]')!)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    draw(dialog)
    await user.click(within(dialog).getByRole('checkbox', { name: CONFIRMATION }))
    await user.click(within(dialog).getByRole('button', { name: 'Firmar consentimiento' }))

    // What is on screen is what is being saved: it can be neither erased nor drawn over.
    expect(within(dialog).getByRole('button', { name: 'Borrar' })).toBeDisabled()
    const taken = vi.mocked(HTMLCanvasElement.prototype.toDataURL).mock.calls.length
    draw(dialog)
    expect(HTMLCanvasElement.prototype.toDataURL).toHaveBeenCalledTimes(taken)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    release()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('says when they could not be loaded, and lets them be asked again', async () => {
    let fails = true
    mockConsents({ list: () => (fails ? { status: 500 } : undefined) })
    const user = userEvent.setup()
    await openTab(user)

    expect(await screen.findByText('No pudimos cargar los consentimientos.')).toBeInTheDocument()
    expect(screen.queryByText('Por firmar')).not.toBeInTheDocument()
    fails = false
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('cell', { name: toxin.title })).toBeInTheDocument()
  })
})
