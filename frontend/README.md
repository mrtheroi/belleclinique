# Belle Clinique — Frontend

SPA de Belle Clinique. Versión **0.48.0** (`package.json`, ver [CHANGELOG.md](CHANGELOG.md)).

## Stack

| Pieza | Uso |
|-------|-----|
| React 19 + TypeScript estricto | Interfaz |
| Vite | Servidor de desarrollo y build |
| TanStack Router | Rutas por archivo en `src/routes` |
| TanStack Query | Datos del servidor y caché |
| shadcn/ui (Radix) + Tailwind 4 | Componentes y estilos con los tokens de Belle Clinique |
| react-day-picker | Base del calendario de shadcn (fecha de la agenda) |
| Zod | Valida las respuestas de la API |
| Vitest + Testing Library | Pruebas |
| oxlint + Prettier | Lint y formato |

## Configuración

| Variable | Para qué sirve |
|----------|----------------|
| `BACKEND_URL` | A dónde manda Vite `/api` y `/sanctum` (por omisión `http://localhost:8000`) |

El backend debe tener `localhost:5173` en `SANCTUM_STATEFUL_DOMAINS`.

## Despliegue

`VITE_API_URL` es la dirección del backend; se lee al construir, así que cambiarla pide un nuevo despliegue. En desarrollo se deja vacía y Vite reenvía `/api` y `/sanctum` a `BACKEND_URL`.

## Comandos

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # pruebas
npm run typecheck    # TypeScript
npm run lint         # oxlint
```

## Autenticación

1. El login pide `/sanctum/csrf-cookie` y luego `POST /api/login`; la sesión vive en una cookie.
2. `GET /api/me` trae la persona con su rol y permisos; el menú y las acciones dependen de ellos (`can(me, 'clients.create')`).
3. Los permisos se vuelven a pedir al regresar a la ventana. Si la sesión terminó, se vuelve al login.
4. Al cerrar sesión o al vencer la sesión se borra la caché, para que la siguiente cuenta no vea nada de la anterior.

## Páginas

El backend revisa el permiso de cada petición; la tabla dice dónde aparece el acceso en la interfaz.

| Ruta | Página | Quién la ve en el menú o en el expediente |
|------|--------|---------|
| `/login` | Inicio de sesión | — |
| `/invitacion` | Crear la contraseña desde el correo | — |
| `/` | Inicio | sesión |
| `/usuarios` | Usuarios e invitaciones | Administración |
| `/roles` | Roles y permisos | Administración |
| `/agenda` | Agenda del día por especialista | `appointments.view` («Nueva cita» con `appointments.create`, `clients.view` y `services.view`; cambiar una cita con `appointments.update`) |
| `/servicios` | Catálogo de servicios | `services.view` |
| `/pacientes` | Lista y alta de pacientes | `clients.view` |
| `/pacientes/$clientId` | Expediente: historia clínica y notas de evolución | `clients.view` (historia y notas con `records.view`) |
| `/pacientes/$clientId/historia` | Captura de la historia clínica | `records.create` |
| `/expedientes` | Avance de los expedientes: historia clínica y consentimientos pendientes | `clients.view` y `records.view` |
| `/inventario` | Existencias por lote y movimientos | `inventory.view` (agregar artículos con `inventory.create`; corregirlos y registrar movimientos con `inventory.update`) |
| `/ventas` | Abrir la caja, cobrar, ventas del día y cancelarlas | `sales.view` (abrir la caja y cobrar con `sales.create`; cancelar con `sales.delete`) |
| `/reportes` | Próximamente | `reports.view` |

## Arquitectura

Las rutas solo conectan la URL con la página; cada módulo tiene su API, sus páginas y sus componentes.

```
src/
├── lib/
│   ├── api-client.ts                    # fetch con cookie, CSRF y errores de la API
│   ├── initials.ts                      # Iniciales de un nombre para el avatar
│   ├── json-api.ts                      # Lee y escribe documentos JSON:API
│   ├── use-debounced-value.ts           # Espera a que se deje de escribir (búsquedas)
│   ├── utils.ts                         # Utilidades de clases (cn)
│   └── validation-errors.ts             # Errores 422 por campo
├── modules/
│   ├── agenda/
│   │   ├── agenda-api.ts                # Citas del día, título del día y días que abre la clínica
│   │   ├── agenda-page.tsx              # Agenda del día: columnas, filtro por área y hora actual
│   │   ├── appointment-block.tsx        # Una cita en su hora, con el color de su área
│   │   ├── appointment-detail-dialog.tsx   # Detalle de la cita: siguiente estado, no asistió, reagendar, cancelar, quién la atiende y expediente
│   │   ├── appointment-states.ts        # Nombre, color e ícono de cada estado de la cita
│   │   ├── appointment-status-badge.tsx # Estado de la cita con su ícono
│   │   ├── day-grid.ts                  # Cuadrícula de 9:00 a 18:00, citas lado a lado, horas libres y quién está ocupada
│   │   ├── day-side-panel.tsx           # Sigue y Horas libres
│   │   ├── new-appointment-dialog.tsx   # Nueva cita: paciente, servicio, fecha, hora y especialista
│   │   ├── schedule-fields.tsx          # Fecha, hora y especialista, compartidos por Nueva cita y Reagendar cita
│   │   ├── today-appointment.ts         # Qué cita de hoy se muestra de cada paciente
│   │   └── use-now.ts                   # La hora actual, cada minuto
│   ├── auth/
│   │   ├── auth-api.ts                  # Login, logout y usuario actual
│   │   ├── can.ts                       # ¿Tiene esta persona este permiso?
│   │   ├── invitation-form.tsx          # Formulario de la nueva contraseña
│   │   ├── invitation-page.tsx          # Página de la invitación
│   │   ├── login-form.tsx               # Formulario de acceso
│   │   └── login-page.tsx               # Página de acceso y sus mensajes
│   ├── clients/
│   │   ├── client-data-dialog.tsx       # Diálogo de datos personales y su edición
│   │   ├── client-file-page.tsx         # Expediente del paciente, con su cita de hoy
│   │   ├── client-history-card.tsx      # Tarjeta de la historia en el expediente
│   │   ├── client-notes-card.tsx        # Notas de evolución
│   │   ├── clients-api.ts               # API de pacientes y notas
│   │   ├── clients-page.tsx             # Lista, búsqueda y alta
│   │   ├── clients-table.tsx            # Tabla de pacientes, con su cita de hoy
│   │   ├── clinical-history-api.ts      # API de la historia clínica
│   │   ├── clinical-history-form.ts     # Secciones, preguntas, límites y avisos
│   │   ├── clinical-history-page.tsx    # Captura sección por sección
│   │   ├── clinical-history-summary.tsx # Resumen para la revisión
│   │   ├── new-client-dialog.tsx        # Formulario de paciente (alta y edición)
│   │   └── signature-pad.tsx            # Área de firma
│   ├── roles/
│   │   ├── permissions-table.tsx        # Tabla de permisos por módulo
│   │   ├── roles-api.ts                 # API de roles y permisos
│   │   └── roles-page.tsx               # Página de roles
│   ├── services/
│   │   ├── service-dialog.tsx           # Ventana para crear y editar un servicio
│   │   ├── services-api.ts              # Servicios: lista, alta, cambios y formato del precio
│   │   ├── services-page.tsx            # Lista con búsqueda, áreas y encendido
│   │   └── services-table.tsx           # Tabla de servicios
│   ├── shell/
│   │   ├── account-menu.tsx             # Menú de la cuenta y cierre de sesión
│   │   ├── app-sidebar.tsx              # Menú lateral por permisos
│   │   ├── mobile-top-bar.tsx           # Barra superior en móvil
│   │   ├── module-placeholder.tsx       # Módulos que todavía no existen
│   │   ├── modules.ts                   # Módulos, rutas y su permiso
│   │   └── sidebar-edge-toggle.tsx      # Flecha para abrir y cerrar el menú
│   ├── specialists/
│   │   ├── area-badges.tsx              # Etiquetas de colores de las áreas
│   │   ├── areas.ts                     # Áreas que atiende una especialista y sus nombres, en plural y en singular
│   │   ├── change-specialist-dialog.tsx # Asignar, cambiar o quitar a la especialista a cargo de una paciente
│   │   ├── specialist-change-history.tsx # Historial de cambios de especialista de una paciente
│   │   ├── specialist-dialog.tsx        # Marcar, editar o quitar a una especialista: áreas, cabina y a quién pasan sus pacientes
│   │   ├── specialist-in-charge-card.tsx # Tarjeta de la especialista a cargo en el expediente
│   │   ├── specialist-in-charge-summary.tsx # Especialista a cargo y último cambio, en los datos personales
│   │   └── specialist-profile-fields.tsx # Campos de áreas y cabina, al invitar y al editar
│   └── users/
│       ├── format-last-access.ts        # «Hace 5 minutos», «Ayer»…
│       ├── invite-user-dialog.tsx       # Diálogo de invitación
│       ├── users-api.ts                 # API de usuarios
│       ├── users-page.tsx               # Página de usuarios
│       └── users-table.tsx              # Tabla con rol y acceso
└── routes/
    ├── __root.tsx                       # Raíz y pantalla de reintento
    ├── _app.tsx                         # Layout con sesión, menú y cierre de sesión
    ├── _app/                            # Una ruta por página (ver la tabla de páginas)
    ├── invitacion.tsx                   # Ruta de la invitación
    └── login.tsx                        # Ruta de acceso
```
