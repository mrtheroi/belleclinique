import { formatLastAccess } from './format-last-access'

const now = new Date(2026, 11, 23, 12, 0)

describe('formatLastAccess', () => {
  it('says the person has not logged in yet', () => {
    expect(formatLastAccess(null, now)).toBe('Aún no entra')
  })

  it('uses Hoy and Ayer with a 24-hour time', () => {
    expect(formatLastAccess(new Date(2026, 11, 23, 8, 42).toISOString(), now)).toBe('Hoy, 8:42')
    expect(formatLastAccess(new Date(2026, 11, 22, 18, 10).toISOString(), now)).toBe('Ayer, 18:10')
    expect(formatLastAccess(new Date(2026, 11, 22, 0, 5).toISOString(), now)).toBe('Ayer, 0:05')
  })

  it('shows the date for older accesses', () => {
    expect(formatLastAccess(new Date(2026, 9, 30, 9, 0).toISOString(), now)).toBe('30 oct 2026')
    expect(formatLastAccess(new Date(2026, 11, 21, 23, 59).toISOString(), now)).toBe('21 dic 2026')
  })
})
