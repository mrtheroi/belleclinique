import { JSON_API_MEDIA_TYPE } from './json-api'

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown

  constructor(status: number, body: unknown) {
    super(`API request failed with status ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

function readCookie(name: string): string | undefined {
  const entry = document.cookie.split('; ').find((cookie) => cookie.startsWith(`${name}=`))
  return entry === undefined ? undefined : decodeURIComponent(entry.slice(name.length + 1))
}

/** The backend's address in a deployed build; empty in development, where Vite proxies `/api` and `/sanctum`. */
function apiBaseUrl(): string {
  return (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')
}

export async function apiRequest(path: string, init: RequestInit = {}): Promise<unknown> {
  const headers = new Headers(init.headers)
  headers.set('Accept', JSON_API_MEDIA_TYPE)
  headers.set('X-Requested-With', 'XMLHttpRequest')
  if (init.body !== undefined) {
    headers.set('Content-Type', JSON_API_MEDIA_TYPE)
  }
  const xsrfToken = readCookie('XSRF-TOKEN')
  if (xsrfToken !== undefined) {
    headers.set('X-XSRF-TOKEN', xsrfToken)
  }

  const response = await fetch(`${apiBaseUrl()}${path}`, { ...init, headers, credentials: 'include' })
  const text = await response.text()
  const body: unknown = text === '' ? null : JSON.parse(text)

  if (!response.ok) {
    throw new ApiError(response.status, body)
  }

  return body
}
