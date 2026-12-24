import captured from '@/test/captured-documents.json'
import { ApiError } from '@/lib/api-client'
import { validationErrors } from '@/lib/validation-errors'
import { fetchCurrentUser } from '@/modules/auth/auth-api'
import { inviteUser, updateUser, usersQuery } from '@/modules/users/users-api'

function respondWith(body: unknown, status = 200) {
  const fetchMock = vi.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify(body), { status }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

it('parses the users list the backend really sends', async () => {
  const fetchMock = respondWith(captured.list)
  const page = await (usersQuery(1).queryFn as () => Promise<unknown>)()
  expect(page).toMatchObject({ currentPage: 1, lastPage: 1, total: 2, active: 2 })
  expect((page as { users: { id: unknown; role: string }[] }).users.map((u) => [u.id, u.role])).toEqual([
    ['1', 'Administración'],
    ['2', 'Asistente'],
  ])
  const url = String(fetchMock.mock.calls[0]?.[0])
  expect(decodeURIComponent(url)).toContain('include=roles')
  expect(decodeURIComponent(url)).toContain('page[size]=25')
})

it('parses the PATCH and POST documents', async () => {
  const patchMock = respondWith(captured.patch)
  expect(await updateUser('2', { role: 'Administración' })).toMatchObject({ id: '2', role: 'Administración' })
  const [, init] = patchMock.mock.calls[0] as unknown as [string, RequestInit]
  expect(JSON.parse(String(init.body))).toEqual({
    data: { type: 'users', id: '2', attributes: { role: 'Administración' } },
  })
  expect(new Headers(init.headers).get('Content-Type')).toBe('application/vnd.api+json')
  respondWith(captured.post, 201)
  expect(await inviteUser({ name: 'Bea', email: 'bea@x.test', role: 'Asistente' })).toMatchObject({
    id: '3',
    role: 'Asistente',
    status: 'invited',
  })
})

it('parses /me and maps 422 errors by pointer', async () => {
  respondWith(captured.me)
  const me = await fetchCurrentUser()
  expect(me?.id).toBe('1')
  expect(me?.permissions).toHaveLength(21)
  expect(validationErrors(new ApiError(422, captured.invite422))).toEqual({
    name: 'Escribe su nombre.',
    email: 'Ese correo ya tiene una cuenta.',
    role: 'Elige un rol.',
  })
})
