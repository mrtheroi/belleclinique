import { onlineManager } from '@tanstack/react-query'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { toJpeg } from '@/modules/clients/photo-file'
import {
  appointmentsDocument,
  clientDocument,
  clientFixture,
  meDocument,
  sentDocument,
  validationErrorDocument,
} from '@/test/json-api'
import { mockApi, renderApp } from '@/test/render-app'

// jsdom opens no images: what the browser does with the file is tested apart.
vi.mock('@/modules/clients/photo-file', () => ({ toJpeg: vi.fn() }))

const JPEG = 'data:image/jpeg;base64,FOTO'
const me = { id: 1, name: 'Adriana Belmonte', email: 'adriana@belleclinique.test' }
const assistant = (...permissions: string[]) => ({
  ...me,
  role: 'Asistente' as const,
  permissions: ['clients.view', 'records.view', ...permissions],
})

type Photo = { id: string; session_id: string; moment: 'before' | 'after'; angle: 'front' | 'left' | 'right' }
const front: Photo = { id: '3', session_id: '21', moment: 'before', angle: 'front' }
const resource = ({ id, ...attributes }: Photo) => ({
  id,
  type: 'session-photos',
  attributes: { ...attributes, uploaded_by_name: 'Adriana Belmonte', url: `https://fotos.test/${id}.jpg` },
})
const session = (id: string, service_name: string, date: string) => ({
  id,
  type: 'treatment-sessions',
  attributes: {
    date,
    service_name,
    status: 'finished',
    specialist_name: 'Paola Ríos',
    recorded: false,
    revision: 0,
    lot: null,
    dose: null,
    note: null,
  },
})
const consent = {
  id: '9',
  type: 'consents',
  attributes: { kind: 'photos', title: 'Toma y uso de fotografías', signed_on: '2026-07-18', captured_by_name: 'x' },
}

type Answer = { status: number; body?: unknown } | undefined

function mockPhotos({
  photos = [front],
  sessions = [session('21', 'Relleno de labios', '2026-10-06')],
  consents = [consent],
  user = me,
  list,
  save,
}: {
  photos?: Photo[]
  sessions?: ReturnType<typeof session>[]
  consents?: (typeof consent)[]
  user?: Parameters<typeof meDocument>[0]
  list?: () => Answer
  save?: () => Answer
} = {}) {
  let stored = [...photos]
  return mockApi((url, init) => {
    const path = url.split('?')[0] ?? url
    if (path === '/api/me') return { status: 200, body: meDocument(user) }
    if (path === '/api/appointments') return { status: 200, body: appointmentsDocument([]) }
    if (path === '/api/clients/2') return { status: 200, body: clientDocument(clientFixture({ id: 2, name: 'Lucía Fernández' })) }
    if (path === '/api/clients/2/notes') return { status: 200, body: { data: [] } }
    if (path === '/api/clients/2/clinical-history') return { status: 200, body: { data: null } }
    if (path === '/api/clients/2/sessions') return { status: 200, body: { data: sessions } }
    if (path === '/api/clients/2/consents') return { status: 200, body: { data: consents } }
    if (path === '/api/clients/2/photos') return list?.() ?? { status: 200, body: { data: stored.map(resource) } }
    const slot = /^\/api\/clients\/2\/sessions\/(\d+)\/photos\/(before|after)\/(front|left|right)$/.exec(path)
    if (slot === null || init?.method !== 'PUT') return undefined
    const refused = save?.()
    if (refused !== undefined) return refused
    const [, session_id, moment, angle] = slot as unknown as [string, string, Photo['moment'], Photo['angle']]
    const photo: Photo = { id: '8', session_id, moment, angle }
    stored = [...stored.filter((item) => item.moment !== moment || item.angle !== angle), photo]
    return { status: 201, body: { data: resource(photo) } }
  })
}

async function openTab(user: UserEvent) {
  renderApp('/pacientes/2')
  await user.click(await screen.findByRole('tab', { name: 'Fotos' }))
}

const file = new File(['x'], 'foto.jpg', { type: 'image/jpeg' })
const sentPhoto = (fetchMock: ReturnType<typeof mockPhotos>) => fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')

beforeEach(() => {
  vi.mocked(toJpeg).mockResolvedValue(JPEG)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('photos of a patient', () => {
  it('shows each session with its photos before and after, as in the design', async () => {
    mockPhotos({
      user: assistant(),
      sessions: [session('21', 'Relleno de labios', '2026-10-06'), session('20', 'Peeling', '2026-07-18')],
    })
    await openTab(userEvent.setup())

    const card = await screen.findByRole('region', { name: 'Relleno de labios, 6 oct 2026' })
    expect(within(card).getByText('Mismo ángulo y misma luz antes y después, para poder comparar.')).toBeInTheDocument()
    expect(await within(card).findByRole('img', { name: 'Antes, Frente' })).toHaveAttribute('src', 'https://fotos.test/3.jpg')
    expect(within(within(card).getByRole('group', { name: 'Después' })).getAllByText(/Frente|Perfil/).map((label) => label.textContent)).toEqual([
      'Frente',
      'Perfil izq.',
      'Perfil der.',
    ])
    expect(within(screen.getByRole('region', { name: 'Peeling, 18 jul 2026' })).queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/^Agregar foto/)).not.toBeInTheDocument()
  })

  it('adds a photo in its place', async () => {
    const fetchMock = mockPhotos()
    const user = userEvent.setup()
    await openTab(user)
    await user.upload(await screen.findByLabelText('Agregar foto: Después, Perfil izq.'), file)

    expect(await screen.findByText('Foto guardada')).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'Después, Perfil izq.' })).toBeInTheDocument()
    expect(toJpeg).toHaveBeenCalledWith(file)
    const [url, init] = sentPhoto(fetchMock)!
    expect(url).toBe('/api/clients/2/sessions/21/photos/after/left')
    expect(sentDocument(init)).toEqual({ data: { type: 'session-photos', attributes: { image: JPEG, replaces: null } } })
  })

  it('opens a photo, and replaces it warning that the current one is deleted', async () => {
    const fetchMock = mockPhotos()
    const user = userEvent.setup()
    await openTab(user)
    await user.click(await screen.findByRole('button', { name: 'Ver foto: Antes, Frente' }))

    const dialog = await screen.findByRole('dialog', { name: 'Antes, Frente' })
    expect(within(dialog).getByText('Relleno de labios, 6 oct 2026. La subió Adriana Belmonte.')).toBeInTheDocument()
    expect(within(dialog).getByText('Al reemplazarla, la foto actual se borra.')).toBeInTheDocument()
    await user.upload(within(dialog).getByLabelText('Reemplazar foto'), file)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByRole('img', { name: 'Antes, Frente' })).toHaveAttribute('src', 'https://fotos.test/8.jpg')
    expect(sentDocument(sentPhoto(fetchMock)![1])).toMatchObject({ data: { attributes: { replaces: '3' } } })
  })

  it('does not offer to replace a photo without permission', async () => {
    mockPhotos({ user: assistant('records.create') })
    const user = userEvent.setup()
    await openTab(user)
    await user.click(await screen.findByRole('button', { name: 'Ver foto: Antes, Frente' }))

    const dialog = await screen.findByRole('dialog', { name: 'Antes, Frente' })
    expect(within(dialog).queryByLabelText('Reemplazar foto')).not.toBeInTheDocument()
  })

  it('asks for the photographs consent before taking any photo', async () => {
    mockPhotos({ consents: [], photos: [] })
    await openTab(userEvent.setup())

    expect(await screen.findByText('Falta el consentimiento de fotografías')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Relleno de labios, 6 oct 2026' })).toBeInTheDocument()
    expect(screen.queryByLabelText(/^Agregar foto/)).not.toBeInTheDocument()
  })

  it('says why a photo was not saved, and lets the same file be chosen again', async () => {
    let answer: Answer = { status: 500 }
    mockPhotos({ photos: [], save: () => answer })
    const user = userEvent.setup()
    await openTab(user)
    const input = await screen.findByLabelText('Agregar foto: Antes, Frente')
    await user.upload(input, file)
    expect(await screen.findByText('No pudimos guardar la foto. Inténtalo de nuevo.')).toBeInTheDocument()

    const meanwhile = 'Alguien más cambió esta foto mientras tanto. Revísala antes de reemplazarla.'
    answer = { status: 422, body: validationErrorDocument({ replaces: meanwhile }) }
    await user.upload(input, file)
    expect(await screen.findByText(meanwhile)).toBeInTheDocument()

    vi.mocked(toJpeg).mockRejectedValueOnce(new Error('unreadable'))
    await user.upload(input, file)
    expect(await screen.findByText('No pudimos abrir la foto. Elige otra.')).toBeInTheDocument()

    answer = undefined
    await user.upload(input, file)
    expect(await screen.findByRole('img', { name: 'Antes, Frente' })).toBeInTheDocument()
  })

  it('does not lose the saved photo to a list asked for before saving it', async () => {
    let asked = 0
    let release: () => void = () => {}
    const slow = new Promise<void>((resolve) => {
      release = resolve
    })
    const respond = mockPhotos().getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const answer = await respond(input, init)
      // The second list is read now, before the photo is saved, and arrives after it.
      if (input === '/api/clients/2/photos' && ++asked === 2) await slow
      return answer
    })
    const user = userEvent.setup()
    await openTab(user)
    fireEvent.error(await screen.findByRole('img', { name: 'Antes, Frente' }))
    await waitFor(() => expect(asked).toBe(2))
    await user.upload(screen.getByLabelText('Agregar foto: Después, Frente'), file)
    expect(await screen.findByRole('img', { name: 'Después, Frente' })).toBeInTheDocument()

    release()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.getByRole('img', { name: 'Después, Frente' })).toBeInTheDocument()
  })

  it('says that someone else filled the place first, next to their photo', async () => {
    const meanwhile = 'Alguien más cambió esta foto mientras tanto. Revísala antes de reemplazarla.'
    let list: Photo[] = []
    mockPhotos({
      list: () => ({ status: 200, body: { data: list.map(resource) } }),
      save: () => {
        list = [front]
        return { status: 422, body: validationErrorDocument({ replaces: meanwhile }) }
      },
    })
    const user = userEvent.setup()
    await openTab(user)
    await user.upload(await screen.findByLabelText('Agregar foto: Antes, Frente'), file)

    expect(await screen.findByRole('img', { name: 'Antes, Frente' })).toBeInTheDocument()
    expect(screen.getByText(meanwhile)).toBeInTheDocument()
    // Once it is looked at, the message has done its work.
    await user.click(screen.getByRole('button', { name: 'Ver foto: Antes, Frente' }))
    expect(screen.queryByText(meanwhile)).not.toBeInTheDocument()
  })

  it('does not say a photo was not saved next to it, when only the answer was lost', async () => {
    let list: Photo[] = []
    mockPhotos({
      list: () => ({ status: 200, body: { data: list.map(resource) } }),
      save: () => {
        list = [front]
        return { status: 504 }
      },
    })
    const user = userEvent.setup()
    await openTab(user)
    await user.upload(await screen.findByLabelText('Agregar foto: Antes, Frente'), file)

    expect(await screen.findByRole('img', { name: 'Antes, Frente' })).toBeInTheDocument()
    expect(screen.queryByText('No pudimos guardar la foto. Inténtalo de nuevo.')).not.toBeInTheDocument()
  })

  it('shows in the open photo the one someone else left meanwhile, and replaces that one', async () => {
    const meanwhile = 'Alguien más cambió esta foto mientras tanto. Revísala antes de reemplazarla.'
    let list: Photo[] = [front]
    let answer: Answer
    const fetchMock = mockPhotos({
      list: () => ({ status: 200, body: { data: list.map(resource) } }),
      save: () => {
        list = [{ ...front, id: '5' }]
        return answer
      },
    })
    answer = { status: 422, body: validationErrorDocument({ replaces: meanwhile }) }
    const user = userEvent.setup()
    await openTab(user)
    await user.click(await screen.findByRole('button', { name: 'Ver foto: Antes, Frente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Antes, Frente' })
    await user.upload(within(dialog).getByLabelText('Reemplazar foto'), file)

    expect(await within(dialog).findByText(meanwhile)).toBeInTheDocument()
    await waitFor(() => expect(within(dialog).getByRole('img')).toHaveAttribute('src', 'https://fotos.test/5.jpg'))
    answer = undefined
    await user.upload(within(dialog).getByLabelText('Reemplazar foto'), file)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const replaced = fetchMock.mock.calls
      .filter(([, init]) => init?.method === 'PUT')
      .map(([, init]) => (sentDocument(init) as { data: { attributes: { replaces: string } } }).data.attributes.replaces)
    expect(replaced).toEqual(['3', '5'])
  })

  it('does not say in the open photo that it was not saved, when only the answer was lost', async () => {
    let list: Photo[] = [front]
    mockPhotos({
      list: () => ({ status: 200, body: { data: list.map(resource) } }),
      save: () => {
        list = [{ ...front, id: '5' }]
        return { status: 504 }
      },
    })
    const user = userEvent.setup()
    await openTab(user)
    await user.click(await screen.findByRole('button', { name: 'Ver foto: Antes, Frente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Antes, Frente' })
    await user.upload(within(dialog).getByLabelText('Reemplazar foto'), file)

    await waitFor(() => expect(within(dialog).getByRole('img')).toHaveAttribute('src', 'https://fotos.test/5.jpg'))
    expect(within(dialog).queryByText('No pudimos guardar la foto. Inténtalo de nuevo.')).not.toBeInTheDocument()
  })

  it('does not ask for new links after saving, which would download every photo again', async () => {
    const fetchMock = mockPhotos()
    const user = userEvent.setup()
    await openTab(user)
    await user.upload(await screen.findByLabelText('Agregar foto: Después, Frente'), file)
    expect(await screen.findByRole('img', { name: 'Después, Frente' })).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/clients/2/photos')).toHaveLength(1)
  })

  it('asks for new links when the open photo does not open', async () => {
    const fetchMock = mockPhotos()
    const user = userEvent.setup()
    await openTab(user)
    await user.click(await screen.findByRole('button', { name: 'Ver foto: Antes, Frente' }))
    const dialog = await screen.findByRole('dialog', { name: 'Antes, Frente' })
    fireEvent.error(within(dialog).getByRole('img'))

    await waitFor(() => expect(fetchMock.mock.calls.filter(([url]) => url === '/api/clients/2/photos')).toHaveLength(2))
  })

  it('goes on saving when leaving the tab, and says if it could not be saved', async () => {
    let release: () => void = () => {}
    const slow = new Promise<void>((resolve) => {
      release = resolve
    })
    const respond = mockPhotos({ photos: [], save: () => ({ status: 500 }) }).getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (init?.method === 'PUT') await slow
      return respond(input, init)
    })
    const user = userEvent.setup()
    await openTab(user)
    await user.upload(await screen.findByLabelText('Agregar foto: Antes, Frente'), file)
    await user.click(screen.getByRole('tab', { name: 'Ficha' }))
    await user.click(screen.getByRole('tab', { name: 'Fotos' }))
    expect(await screen.findByLabelText('Agregar foto: Antes, Frente')).toBeDisabled()

    await user.click(screen.getByRole('tab', { name: 'Ficha' }))
    release()
    expect(await screen.findByText('No pudimos guardar la foto. Inténtalo de nuevo.')).toBeInTheDocument()
  })

  it('says so when there is no connection, instead of waiting without a word', async () => {
    mockPhotos({ photos: [] })
    const user = userEvent.setup()
    await openTab(user)
    const input = await screen.findByLabelText('Agregar foto: Antes, Frente')
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'))
    onlineManager.setOnline(false)
    try {
      await user.upload(input, file)
      expect(await screen.findByText('No pudimos guardar la foto. Inténtalo de nuevo.')).toBeInTheDocument()
    } finally {
      onlineManager.setOnline(true)
    }
  })

  it('asks for new links when a photo does not open, as its link may have expired', async () => {
    const fetchMock = mockPhotos()
    await openTab(userEvent.setup())
    const asked = () => fetchMock.mock.calls.filter(([url]) => url === '/api/clients/2/photos').length
    const image = await screen.findByRole('img', { name: 'Antes, Frente' })
    expect(asked()).toBe(1)
    fireEvent.error(image)
    await waitFor(() => expect(asked()).toBe(2))
    fireEvent.error(image)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(asked()).toBe(2)
    // It opened with the new link, so another failure is another link that expired.
    fireEvent.load(image)
    fireEvent.error(image)
    await waitFor(() => expect(asked()).toBe(3))
  })

  it('says when they could not be loaded, and lets them be asked again', async () => {
    let fails = true
    mockPhotos({ list: () => (fails ? { status: 500 } : undefined) })
    const user = userEvent.setup()
    await openTab(user)

    expect(await screen.findByText('No pudimos cargar las fotos.')).toBeInTheDocument()
    fails = false
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('img', { name: 'Antes, Frente' })).toBeInTheDocument()
  })
})
