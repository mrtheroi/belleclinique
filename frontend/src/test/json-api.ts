// JSON:API documents as the backend sends them, for mocked responses.

type UserFixture = {
  id: number
  name: string
  email: string
  role?: 'Administración' | 'Asistente' | 'Especialista'
  permissions?: string[]
}

export function meDocument(user: UserFixture) {
  const role = user.role ?? 'Administración'
  return {
    data: {
      id: String(user.id),
      type: 'users',
      attributes: { name: user.name, email: user.email, permissions: user.permissions ?? [] },
      relationships: { roles: { data: [{ id: roleIds[role], type: 'roles' }] } },
      links: { self: `http://localhost:8000/api/users/${user.id}` },
    },
    included: [roleObject(role)],
    links: { self: 'http://localhost:8000/api/me' },
  }
}

export type UserListFixture = {
  id: number
  name: string
  email: string
  role: 'Administración' | 'Asistente' | 'Especialista'
  status: 'active' | 'invited' | 'inactive'
  /** Defaults to what the status implies; a pending invitation can be suspended too. */
  is_active?: boolean
  last_login_at: string | null
  specialist?: { areas: ('facial' | 'injectable' | 'body')[]; room: string; patients?: number } | null
}

const roleIds = { Administración: '1', Asistente: '2', Especialista: '3' } as const

function roleObject(name: UserListFixture['role']) {
  return {
    id: roleIds[name],
    type: 'roles',
    attributes: { name, editable: name !== 'Administración', permissions: [] },
    links: { self: `http://localhost:8000/api/roles/${roleIds[name]}` },
  }
}

function userObject(user: UserListFixture) {
  return {
    id: String(user.id),
    type: 'users',
    attributes: {
      name: user.name,
      email: user.email,
      status: user.status,
      is_active: user.is_active ?? user.status !== 'inactive',
      last_login_at: user.last_login_at,
      specialist: user.specialist == null ? null : { patients: 0, ...user.specialist },
    },
    relationships: { roles: { data: [{ id: roleIds[user.role], type: 'roles' }] } },
    links: { self: `http://localhost:8000/api/users/${user.id}` },
  }
}

export function userDocument(user: UserListFixture) {
  return {
    data: userObject(user),
    included: [roleObject(user.role)],
    links: { self: 'http://localhost:8000/api/users' },
  }
}

export function usersDocument(
  users: UserListFixture[],
  page: {
    current_page?: number
    per_page?: number
    total?: number
    last_page?: number
    active?: number
    specialists?: number
  } = {},
) {
  const perPage = page.per_page ?? 25
  const currentPage = page.current_page ?? 1
  const total = page.total ?? users.length
  const roles = [...new Set(users.map((user) => user.role))]
  return {
    data: users.map(userObject),
    included: roles.map(roleObject),
    links: { first: null, last: null, prev: null, next: null, self: 'http://localhost:8000/api/users' },
    meta: {
      page: {
        current_page: currentPage,
        per_page: perPage,
        from: users.length === 0 ? null : (currentPage - 1) * perPage + 1,
        to: users.length === 0 ? null : (currentPage - 1) * perPage + users.length,
        total,
        last_page: page.last_page ?? 1,
      },
      active: page.active ?? users.filter((user) => user.status !== 'inactive').length,
      specialists: page.specialists ?? users.filter((user) => user.specialist != null).length,
    },
  }
}

/** A 422 error document: one error per field, pointed at its attribute. */
export function validationErrorDocument(messages: Record<string, string>) {
  return {
    errors: Object.entries(messages).map(([field, detail]) => ({
      status: '422',
      title: 'Unprocessable Content',
      detail,
      source: { pointer: `/data/attributes/${field}` },
    })),
  }
}

/** The body of a JSON:API request the app sent. */
export function sentDocument(init: RequestInit | undefined): unknown {
  return init?.body === undefined ? undefined : JSON.parse(String(init.body))
}

export type RoleFixture = {
  id: number
  name: 'Administración' | 'Asistente' | 'Especialista'
  permissions: string[]
  users_count: number
}

function roleFixtureObject(role: RoleFixture) {
  return {
    id: String(role.id),
    type: 'roles',
    attributes: {
      name: role.name,
      editable: role.name !== 'Administración',
      permissions: role.permissions,
      users_count: role.users_count,
    },
    links: { self: `http://localhost:8000/api/roles/${role.id}` },
  }
}

export function roleDocument(role: RoleFixture) {
  return { data: roleFixtureObject(role), links: { self: `http://localhost:8000/api/roles/${role.id}` } }
}

export function rolesDocument(roles: RoleFixture[]) {
  return { data: roles.map(roleFixtureObject), links: { self: 'http://localhost:8000/api/roles' } }
}

const ALL_ACTIONS = ['view', 'create', 'update', 'delete']

/** The permission catalog exactly as the backend serves it. */
export const catalogDocument = {
  data: [
    ['appointments', 'Agenda', 'Citas y su estado', ALL_ACTIONS],
    ['clients', 'Pacientes', 'Datos de contacto', ALL_ACTIONS],
    ['records', 'Expedientes', 'Historia clínica, sesiones, fotos, consentimientos', ALL_ACTIONS],
    ['inventory', 'Inventario', 'Existencias y movimientos', ALL_ACTIONS],
    ['sales', 'Ventas y caja', 'Cobros y corte', ALL_ACTIONS],
    ['reports', 'Reportes', 'Ingresos y desempeño', ['view']],
  ].map(([module, label, description, actions]) => ({
    id: module,
    type: 'permission-modules',
    attributes: { label, description, actions },
  })),
  links: { self: 'http://localhost:8000/api/permissions' },
}

export type ClientFixture = {
  id: number
  name: string
  sex: 'female' | 'male' | null
  birth_date: string | null
  marital_status: 'single' | 'married' | 'other' | null
  occupation: string | null
  language: string | null
  religion: string | null
  address: string | null
  /** Left out of the document for people who cannot see the clinical records. */
  has_allergies?: boolean | null
  allergies?: string | null
  clinical_history_status?: 'draft' | 'complete' | null
  photos_consent_signed?: boolean
  phone: string
  email: string | null
  age: number | null
  registered_on: string
  visits_count: number
  last_visit_on: string | null
  specialist: { id: string; name: string } | null
}

export function clientFixture(overrides: Partial<ClientFixture> & Pick<ClientFixture, 'id' | 'name'>): ClientFixture {
  return {
    sex: 'female',
    birth_date: '1990-05-14',
    marital_status: 'married',
    occupation: 'Contadora',
    language: 'Español',
    religion: 'Católica',
    address: 'Av. Juárez 120, Col. Centro',
    has_allergies: false,
    allergies: null,
    phone: '5512345678',
    email: 'paciente@example.com',
    age: 36,
    registered_on: '2026-12-23',
    visits_count: 0,
    last_visit_on: null,
    specialist: null,
    ...overrides,
  }
}

function clientObject({ id, ...attributes }: ClientFixture) {
  return {
    id: String(id),
    type: 'clients',
    attributes,
    links: { self: `http://localhost:8000/api/clients/${id}` },
  }
}

export function clientDocument(client: ClientFixture) {
  return { data: clientObject(client), links: { self: `http://localhost:8000/api/clients/${client.id}` } }
}

export function clientsDocument(
  clients: ClientFixture[],
  page: { current_page?: number; total?: number; last_page?: number } = {},
) {
  const currentPage = page.current_page ?? 1
  return {
    data: clients.map(clientObject),
    links: { first: null, last: null, prev: null, next: null, self: 'http://localhost:8000/api/clients' },
    meta: {
      page: {
        current_page: currentPage,
        per_page: 25,
        from: clients.length === 0 ? null : (currentPage - 1) * 25 + 1,
        to: clients.length === 0 ? null : (currentPage - 1) * 25 + clients.length,
        total: page.total ?? clients.length,
        last_page: page.last_page ?? 1,
      },
    },
  }
}

export type ServiceFixture = {
  id: number
  name: string
  area: 'facial' | 'injectable' | 'body'
  duration_minutes: number
  price: number
  is_active: boolean
}

function serviceObject({ id, ...attributes }: ServiceFixture) {
  return {
    id: String(id),
    type: 'services',
    attributes,
    links: { self: `http://localhost:8000/api/services/${id}` },
  }
}

export function serviceDocument(service: ServiceFixture) {
  return { data: serviceObject(service), links: { self: `http://localhost:8000/api/services/${service.id}` } }
}

export function servicesDocument(services: ServiceFixture[]) {
  return { data: services.map(serviceObject), links: { self: 'http://localhost:8000/api/services' } }
}

export type SpecialistFixture = { id: number; name: string; areas: ('facial' | 'injectable' | 'body')[]; room: string }

export function specialistsDocument(specialists: SpecialistFixture[]) {
  return {
    data: specialists.map(({ id, ...attributes }) => ({
      id: String(id),
      type: 'specialists',
      attributes: { ...attributes, patients: 0 },
      links: { self: `http://localhost:8000/api/specialists/${id}` },
    })),
    links: { self: 'http://localhost:8000/api/specialists' },
  }
}

export type AppointmentFixture = {
  id: number
  date: string
  starts_at: string
  ends_at: string
  duration_minutes: number
  price: number
  status: 'pending' | 'confirmed' | 'waiting' | 'in_progress' | 'finished' | 'no_show' | 'cancelled'
  client_id: number
  client_name: string
  service_id: number
  service_name: string
  area: 'facial' | 'injectable' | 'body'
  specialist_id: number
  specialist_name: string
  room: string
  /** Whether the reader may open the patient's file; the server decides it. True unless a test says otherwise. */
  can_view_client?: boolean
}

function appointmentObject({ id, client_id, service_id, specialist_id, ...attributes }: AppointmentFixture) {
  return {
    id: String(id),
    type: 'appointments',
    attributes: {
      can_view_client: true,
      ...attributes,
      client_id: String(client_id),
      service_id: String(service_id),
      specialist_id: String(specialist_id),
    },
    links: { self: `http://localhost:8000/api/appointments/${id}` },
  }
}

export function appointmentsDocument(appointments: AppointmentFixture[]) {
  return { data: appointments.map(appointmentObject), links: { self: 'http://localhost:8000/api/appointments' } }
}

export type InventoryItemFixture = {
  id: number
  name: string
  type: 'injectable' | 'cabin' | 'retail'
  unit: string
  minimum: number
  price: number | null
  revision: number
  stock: number
  lots: { id: string; lot: string | null; expires_on: string | null; quantity: number }[]
}

function inventoryItemObject({ id, ...attributes }: InventoryItemFixture) {
  return {
    id: String(id),
    type: 'inventory-items',
    attributes,
    links: { self: `http://localhost:8000/api/inventory-items/${id}` },
  }
}

export function inventoryItemDocument(item: InventoryItemFixture) {
  return { data: inventoryItemObject(item), links: { self: 'http://localhost:8000/api/inventory-items' } }
}

export function inventoryItemsDocument(items: InventoryItemFixture[]) {
  return { data: items.map(inventoryItemObject), links: { self: 'http://localhost:8000/api/inventory-items' } }
}

export type CashRegisterFixture = {
  id: number
  opening_cash: number
  opened_on: string
  opened_at: string
  opened_by_name: string
  totals: { card: number; transfer: number; cash: number }
  expected_cash: number
  closing: null | { on: string; at: string; by_name: string; expected_cash: number; counted_cash: number }
}

export function cashRegisterDocument(register: CashRegisterFixture | null) {
  if (register === null) return { data: null }
  const { id, ...attributes } = register
  const links = { self: `http://localhost:8000/api/cash-registers/${id}` }
  return { data: { id: String(id), type: 'cash-registers', attributes, links }, links }
}

export type SaleFixture = {
  id: number
  folio: string
  sold_on: string
  sold_at: string
  register_id: string
  client_name: string
  payment_method: 'card' | 'transfer' | 'cash'
  subtotal: number
  discount_percent: number
  discount: number
  total: number
  lines: { name: string; price: number; quantity: number; is_product: boolean }[]
  cancellation: null | { by_name: string; on: string; at: string; reason: string }
}

function saleObject({ id, ...attributes }: SaleFixture) {
  return { id: String(id), type: 'sales', attributes, links: { self: `http://localhost:8000/api/sales/${id}` } }
}

export function saleDocument(sale: SaleFixture) {
  return { data: saleObject(sale), links: { self: `http://localhost:8000/api/sales/${sale.id}` } }
}

export function salesDocument(sales: SaleFixture[]) {
  return { data: sales.map(saleObject), links: { self: 'http://localhost:8000/api/sales' } }
}

export type SaleOptionFixture = {
  service_id: string | null
  item_id: string | null
  name: string
  price: number
  unit: string | null
  available: number | null
}

export function saleOptionsDocument(options: SaleOptionFixture[]) {
  return {
    data: options.map((attributes) => ({
      id: attributes.service_id === null ? `item-${attributes.item_id}` : `service-${attributes.service_id}`,
      type: 'sale-options',
      attributes,
    })),
    links: { self: 'http://localhost:8000/api/sale-options' },
  }
}
