# Belle Clinique — Backend

API de Belle Clinique en Laravel 13 / PHP 8.4, con una capa de servicios organizada por módulo. Versión **0.47.0** (`config/api.php`, ver [CHANGELOG.md](CHANGELOG.md)).

## Requisitos

- PHP 8.4 y Composer
- PostgreSQL (en la nube; no se levanta localmente)

## Configuración

Copia `.env.example` a `.env` y llena estas variables (los valores nunca se suben al repositorio):

| Variable | Para qué sirve |
|----------|----------------|
| `APP_KEY` | Llave de cifrado (`php artisan key:generate`) |
| `APP_URL` | URL del backend, por ejemplo `http://localhost:8000` |
| `FRONTEND_URL` | URL del frontend; se usa en el enlace de las invitaciones y es el único origen que CORS acepta con credenciales |
| `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Conexión a PostgreSQL |
| `SANCTUM_STATEFUL_DOMAINS` | Dominio del frontend, por ejemplo `localhost:5173` (no lo dejes vacío) |
| `SESSION_DOMAIN` | Dominio de la cookie de sesión |
| `MAIL_MAILER`, `RESEND_API_KEY`, `MAIL_FROM_ADDRESS` | Envío de correos con Resend |
| `CLINIC_ADMIN_NAME`, `CLINIC_ADMIN_EMAIL`, `CLINIC_ADMIN_PASSWORD` | Administrador inicial que crea el seeder |
| `CLINIC_PHYSICIAN_NAME`, `CLINIC_PHYSICIAN_LICENSE` | Nombre y cédula de la médica responsable, para los consentimientos de procedimiento y de producto |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`, `AWS_BUCKET`, `AWS_ENDPOINT` | Almacenamiento **privado** (S3 o compatible) donde se guardan las fotos de los pacientes |
| `CLINIC_TIMEZONE` | Zona horaria de la clínica (por omisión `America/Mexico_City`) |
| `API_VERSION` | Sobrescribe la versión de la API (opcional) |

## Puesta en marcha

```bash
composer install
php artisan migrate             # incluye los roles Administración, Asistente y Especialista
php artisan db:seed            # crea el administrador inicial con CLINIC_ADMIN_*
php artisan db:seed --class=ServiceSeeder   # los 10 servicios de ejemplo del diseño
php artisan db:seed --class=DemoClientsSeeder   # 100 pacientes de prueba (solo para probar, no en producción)
php artisan serve              # http://localhost:8000
```

## Pruebas y calidad

```bash
vendor/bin/pest                # pruebas (SQLite en memoria)
vendor/bin/phpstan analyse     # Larastan al nivel máximo
vendor/bin/pint                # formato
```

## Arquitectura

Cada módulo tiene sus controladores, peticiones, recursos y servicios. Los controladores solo traducen HTTP; las reglas de negocio viven en los servicios.

```
app/
├── Http/
│   └── JsonApi/
│       ├── DocumentRequest.php              # Petición que lee data.type y data.attributes
│       ├── ErrorDocument.php                # Errores como documentos JSON:API
│       ├── PagedRequest.php                 # Lee page[number] y page[size]
│       ├── Resource.php                     # Recurso JSON:API con links.self
│       └── ResourceCollection.php           # Colección con meta.page y links de paginación
├── Models/
│   ├── Appointment.php                      # Cita: paciente, servicio, especialista, día y hora, con la duración y el precio de cuando se agendó
│   ├── Client.php                           # Paciente y sus datos personales
│   ├── ClientNote.php                       # Nota de evolución
│   ├── ClientSpecialistChange.php           # Un cambio de especialista de un paciente
│   ├── ClinicalHistory.php                  # Historia clínica de un paciente
│   ├── Service.php                          # Servicio: área, duración y precio; se apaga, no se borra
│   ├── Specialist.php                       # Perfil de quien atiende pacientes: áreas y cabina
│   └── User.php                             # Persona del personal de la clínica
└── Modules/
    ├── Appointments/
    │   ├── Enums/
    │   │   └── AppointmentStatus.php        # Estados de una cita
    │   ├── Http/
    │   │   ├── Controllers/
    │   │   │   └── AppointmentController.php # Agenda del día, alta y cambios de citas
    │   │   ├── Requests/
    │   │   │   ├── BookAppointmentRequest.php # Valida paciente, servicio, especialista, día y hora
    │   │   │   ├── ListAppointmentsRequest.php # Pide el día
│   │   │   └── UpdateAppointmentRequest.php # Siguiente estado o cambio de especialista
    │   │   └── Resources/
    │   │       └── AppointmentResource.php  # Cita con lo que muestra la agenda
    │   └── Services/
    │       └── AppointmentService.php       # Agenda sin empalmes y asigna la especialista en la primera cita
    ├── Auth/
    │   ├── Http/
    │   │   ├── Controllers/
    │   │   │   └── AuthController.php       # Login, logout y usuario actual
    │   │   ├── Middleware/
    │   │   │   └── EnsureUserIsActive.php   # Corta la sesión de una cuenta suspendida
    │   │   └── Requests/
    │   │       └── LoginRequest.php         # Valida correo y contraseña
    │   └── Services/
    │       └── AuthService.php              # Inicio de sesión y bloqueo tras tres intentos
    ├── Clients/
    │   ├── ClinicalHistory/
    │   │   └── HistoryForm.php              # Preguntas y secciones de la historia en papel
    │   ├── Enums/
    │   │   ├── ClinicalHistoryStatus.php    # Avance o completa
    │   │   ├── MaritalStatus.php            # Soltero, casado u otro
    │   │   └── Sex.php                      # Hombre o mujer
    │   ├── Http/
    │   │   ├── Controllers/
    │   │   │   ├── ClientController.php     # Lista, alta, ficha y corrección de pacientes
    │   │   │   ├── ClientNoteController.php # Notas de evolución
    │   │   │   └── ClinicalHistoryController.php # Leer y guardar la historia clínica
    │   │   ├── Requests/
    │   │   │   ├── CreateClientNoteRequest.php    # Valida una nota
    │   │   │   ├── CreateClientRequest.php        # Valida los datos personales
    │   │   │   ├── ListClientsRequest.php         # Búsqueda y paginación
    │   │   │   ├── SaveClinicalHistoryRequest.php # Valida el avance o la historia completa
    │   │   │   └── UpdateClientRequest.php        # Valida la corrección de datos
    │   │   └── Resources/
    │   │       ├── ClientNoteResource.php         # Nota como recurso JSON:API
    │   │       ├── ClientResource.php             # Paciente como recurso JSON:API
    │   │       └── ClinicalHistoryResource.php    # Historia sin la imagen de la firma
    │   └── Services/
    │       ├── ClientNoteService.php        # Escribe y lista notas
    │       ├── ClientService.php            # Reglas de pacientes
    │       └── ClinicalHistoryService.php   # Guarda el avance o completa la historia
    ├── Permissions/
    │   ├── Http/
    │   │   ├── Controllers/
    │   │   │   ├── PermissionController.php # Catálogo de permisos
    │   │   │   └── RoleController.php       # Roles y sus permisos
    │   │   └── Resources/
    │   │       ├── PermissionModuleResource.php # Permisos de un módulo
    │   │       └── RoleResource.php         # Rol con permisos y número de personas
    │   └── Services/
    │       ├── PermissionCatalog.php        # Módulos y sus cuatro acciones
    │       └── RolePermissionService.php    # Da y quita permisos a un rol
    ├── Services/
    │   ├── Http/
    │   │   ├── Controllers/
    │   │   │   └── ServiceController.php    # Lista, agrega y corrige servicios
    │   │   ├── Requests/
    │   │   │   ├── CreateServiceRequest.php # Valida nombre, área, duración y precio
    │   │   │   └── UpdateServiceRequest.php # Lo mismo, cada campo opcional, y el encendido
    │   │   └── Resources/
    │   │       └── ServiceResource.php      # Servicio con su precio en pesos
    │   └── Services/
    │       └── ServiceCatalogService.php    # Guarda el catálogo
    ├── Specialists/
    │   ├── Enums/
    │   │   └── Area.php                     # Áreas: facial, inyectable, corporal
    │   ├── Http/
    │   │   ├── Controllers/
    │   │   │   ├── ClientSpecialistController.php # Cambia la especialista de un paciente y muestra el historial
    │   │   │   └── SpecialistController.php # Lista de especialistas
    │   │   ├── Requests/
    │   │   │   ├── MoveClientRequest.php    # Valida a la nueva especialista
    │   │   │   └── ValidatesSpecialistProfile.php # Reglas del perfil de especialista, compartidas al invitar y al editar
    │   │   └── Resources/
    │   │       ├── SpecialistChangeResource.php # Un cambio como recurso JSON:API
    │   │       └── SpecialistResource.php   # Especialista con áreas y cabina
    │   └── Services/
    │       ├── ClientSpecialistService.php  # Mueve al paciente y registra el cambio
    │       └── SpecialistService.php        # Asigna o quita el perfil y lista a las especialistas
    └── Users/
        ├── Enums/
        │   └── Role.php                     # Administración, Asistente o Especialista
        ├── Http/
        │   ├── Controllers/
        │   │   ├── InvitationController.php # Acepta la invitación
        │   │   └── UserController.php       # Lista, invita, reenvía y actualiza usuarios
        │   ├── Requests/
        │   │   ├── AcceptInvitationRequest.php # Valida la nueva contraseña
        │   │   ├── InviteUserRequest.php    # Valida nombre, correo y rol
        │   │   ├── ListUsersRequest.php     # Paginación de usuarios
        │   │   └── UpdateUserRequest.php    # Valida rol y acceso
        │   └── Resources/
        │       ├── UserListItemResource.php # Usuario en la lista, con estado y acceso
        │       └── UserResource.php         # Usuario actual con rol y permisos
        ├── Notifications/
        │   └── UserInvitation.php           # Correo de invitación de Belle Clinique
        └── Services/
            ├── InvitationService.php        # Crea la contraseña desde el enlace
            └── UserService.php              # Invitar, cambiar rol y acceso, contar activos
```

## Seguridad

- **Sesión**: Sanctum SPA con cookie y CSRF (`GET /sanctum/csrf-cookie` antes de iniciar sesión).
- **Bloqueo**: tres intentos fallidos bloquean el inicio de sesión un minuto por correo e IP.
- **Cuentas suspendidas**: pierden el acceso aunque tengan una sesión abierta.
- **Permisos**: cada ruta pide su permiso con `can:`; Administración tiene acceso completo.
- **Autoprotección**: nadie puede cambiarse el rol ni quitarse el acceso a sí mismo.
- **Historia clínica**: la imagen de la firma nunca sale en las respuestas.

## API

Todas las peticiones y respuestas usan `Content-Type: application/vnd.api+json`. Los errores siguen JSON:API:

```json
{
  "errors": [
    { "status": "422", "title": "Unprocessable Content", "detail": "Completa este dato.", "source": { "pointer": "/data/attributes/name" } }
  ]
}
```

### Acceso

| Método | Ruta | Permiso |
|--------|------|---------|
| `POST` | `/api/login` | — |
| `POST` | `/api/logout` | sesión |
| `GET` | `/api/me` | sesión |

`POST /api/login`

```json
{ "data": { "type": "sessions", "attributes": { "email": "adriana@belleclinique.mx", "password": "••••••••" } } }
```

Respuesta `200` (igual que `GET /api/me`):

```json
{
  "data": {
    "type": "users",
    "id": "1",
    "attributes": { "name": "Adriana Belmonte", "email": "adriana@belleclinique.mx", "permissions": ["clients.view", "records.view"] },
    "links": { "self": "http://localhost:8000/api/users/1" }
  },
  "links": { "self": "http://localhost:8000/api/login" }
}
```

### Usuarios (solo Administración)

| Método | Ruta | Qué hace |
|--------|------|----------|
| `GET` | `/api/users?page[number]=1&include=roles` | Lista paginada |
| `POST` | `/api/users` | Invita por correo |
| `GET` | `/api/users/{user}` | Un usuario |
| `PATCH` | `/api/users/{user}` | Cambia rol o acceso |
| `POST` | `/api/users/{user}/invitation` | Reenvía la invitación |
| `POST` | `/api/invitations/accept` | Crea la contraseña (pública, con el enlace del correo) |

`POST /api/users`

```json
{ "data": { "type": "users", "attributes": { "name": "Claudia Mena", "email": "claudia@belleclinique.mx", "role": "Asistente" } } }
```

Para invitar a una especialista, manda también su perfil; con el rol Especialista es obligatorio:

```json
{ "data": { "type": "users", "attributes": { "name": "Mariana Ortega", "email": "mariana@belleclinique.mx", "role": "Especialista", "specialist": { "areas": ["facial"], "room": "Consultorio 1" } } } }
```

Respuesta de `GET /api/users`:

```json
{
  "data": [
    {
      "type": "users",
      "id": "2",
      "attributes": { "name": "Claudia Mena", "email": "claudia@belleclinique.mx", "status": "invited", "is_active": true, "last_login_at": null, "specialist": null },
      "relationships": { "roles": { "data": [{ "type": "roles", "id": "2" }] } },
      "links": { "self": "http://localhost:8000/api/users/2" }
    }
  ],
  "meta": { "page": { "current_page": 1, "per_page": 25, "from": 1, "to": 1, "total": 1, "last_page": 1 }, "active": 1, "specialists": 0 },
  "links": { "first": "…", "last": "…", "prev": null, "next": null }
}
```

Si alguien es especialista, `specialist` trae `{ "areas": ["facial"], "room": "Consultorio 1", "patients": 3 }`; `patients` es cuántas pacientes tiene a su cargo.

`PATCH /api/users/{user}`

```json
{ "data": { "type": "users", "id": "2", "attributes": { "role": "Administración", "is_active": false } } }
```

Para que alguien atienda pacientes, con sus áreas y su cabina:

```json
{ "data": { "type": "users", "id": "3", "attributes": { "specialist": { "areas": ["facial", "injectable"], "room": "Consultorio 1" } } } }
```

Las áreas son `facial`, `injectable` y `body` (una o varias) y la cabina admite hasta 100 caracteres.

Para darle el rol Especialista y su perfil en un mismo cambio, manda `"role": "Especialista"` junto con `specialist`.

Para quitarle el perfil:

```json
{ "data": { "type": "users", "id": "3", "attributes": { "specialist": null, "hand_over_to": "4", "role": "Asistente" } } }
```

`hand_over_to` es obligatorio si tiene pacientes a cargo (`null` las deja sin nadie); `role` es obligatorio si su rol es Especialista.

### Roles y permisos (solo Administración)

| Método | Ruta | Qué hace |
|--------|------|----------|
| `GET` | `/api/roles` | Roles con permisos y número de personas |
| `GET` | `/api/roles/{role}` | Un rol |
| `PUT` | `/api/roles/{role}/permissions/{permission}` | Da un permiso, por ejemplo `clients.create` |
| `DELETE` | `/api/roles/{role}/permissions/{permission}` | Quita un permiso |
| `GET` | `/api/permissions` | Catálogo de módulos y acciones |

Respuesta de `GET /api/roles/2`:

```json
{
  "data": {
    "type": "roles",
    "id": "2",
    "attributes": { "name": "Asistente", "editable": true, "permissions": ["clients.view", "clients.create"], "users_count": 3 },
    "links": { "self": "http://localhost:8000/api/roles/2" }
  }
}
```

### Pacientes

| Método | Ruta | Permiso |
|--------|------|---------|
| `GET` | `/api/clients?filter[search]=lucía&page[number]=1` | `clients.view` |
| `GET` | `/api/clients?filter[clinical_history]=incomplete` | `clients.view` y `records.view` |
| `POST` | `/api/clients` | `clients.create` |
| `GET` | `/api/clients/{client}` | `clients.view` |
| `PATCH` | `/api/clients/{client}` | `clients.update` |
| `GET` | `/api/clients/{client}/notes` | `records.view` |
| `POST` | `/api/clients/{client}/notes` | `records.create` |
| `GET` | `/api/clients/{client}/sessions` | `records.view` |
| `PUT` | `/api/clients/{client}/sessions/{session}` | `records.create`; cambiar una ya registrada, también `records.update` |
| `GET` | `/api/clients/{client}/photos` | `records.view` |
| `PUT` | `/api/clients/{client}/sessions/{session}/photos/{moment}/{angle}` | `records.create`; reemplazar también `records.update` |
| `GET` | `/api/clients/{client}/consents` | `records.view` |
| `GET` | `/api/clients/{client}/consents/{consent}` | `records.view` |
| `POST` | `/api/clients/{client}/consents/preview` | `records.create` |
| `POST` | `/api/clients/{client}/consents` | `records.create` |

Quien tiene el rol Especialista solo ve a sus pacientes y a los que atiende hoy: la lista solo los trae a ellos y cualquier otro responde 404.

Cada paciente trae `specialist: { "id": "3", "name": "Dra. Mariana Ortega" }`, o `null` si nadie la tiene a cargo. Con `records.view` trae también `clinical_history_status` (`null`, `draft` o `complete`) y `photos_consent_signed`.

`POST /api/clients` (solo `name`, `sex` y `phone` son obligatorios; las alergias solo con `records.view`):

```json
{
  "data": {
    "type": "clients",
    "attributes": {
      "name": "Lucía Fernández Ortiz",
      "sex": "female",
      "birth_date": "1990-05-14",
      "marital_status": "married",
      "phone": "5512345678",
      "email": "lucia@correo.mx",
      "has_allergies": true,
      "allergies": "Penicilina"
    }
  }
}
```

Respuesta `201`:

```json
{
  "data": {
    "type": "clients",
    "id": "7",
    "attributes": {
      "name": "Lucía Fernández Ortiz", "sex": "female", "birth_date": "1990-05-14", "age": 36,
      "marital_status": "married", "occupation": null, "language": null, "religion": null, "address": null,
      "has_allergies": true, "allergies": "Penicilina",
      "clinical_history_status": null, "photos_consent_signed": false,
      "phone": "5512345678", "email": "lucia@correo.mx", "registered_on": "2026-12-24",
      "visits_count": 0, "last_visit_on": null
    },
    "links": { "self": "http://localhost:8000/api/clients/7" }
  }
}
```

`POST /api/clients/{client}/notes`

```json
{ "data": { "type": "client-notes", "attributes": { "body": "Labios sin inflamación. Revisar en 15 días." } } }
```

Respuesta `201`: `{ "data": { "type": "client-notes", "id": "9", "attributes": { "body": "…", "author_name": "Adriana Belmonte", "written_on": "2026-12-24" } } }`

`PUT /api/clients/{client}/sessions/{session}`: una sesión es una cita en curso o terminada, y su id es el de la cita. Reemplaza los tres datos (el que falte queda vacío) y hace falta al menos uno. `revision` es la que trae la sesión en la lista (`0` si nadie la ha registrado); si alguien la guardó mientras tanto, responde `422`:

```json
{ "data": { "type": "treatment-sessions", "id": "30", "attributes": { "lot": "L-2240", "dose": "24 U", "note": "Frente y entrecejo.", "revision": 0 } } }
```

Respuesta `200` (la lista trae las sesiones de la más reciente a la más antigua; las que nadie ha registrado tienen `recorded: false`):

```json
{
  "data": {
    "type": "treatment-sessions",
    "id": "30",
    "attributes": {
      "date": "2026-12-22", "status": "finished", "service_name": "Toxina botulínica", "specialist_name": "Dra. Mariana Ortega",
      "recorded": true, "revision": 1, "lot": "L-2240", "dose": "24 U", "note": "Frente y entrecejo."
    }
  }
}
```

**Consentimientos.** Primero se pide el texto ya lleno con `POST …/consents/preview` (no guarda nada) y luego se firma ese mismo texto. Un consentimiento firmado no se cambia ni se borra. Según `kind`: `procedure` pide `procedure`; `photos` pide `use` (`clinical` o `promotional`) y `face` (`shown` o `hidden`); `product` pide `treatment`, `product` y `zones`.

```json
{ "data": { "type": "consent-previews", "attributes": { "kind": "procedure", "procedure": "Toxina botulínica" } } }
```

Respuesta `200`: `title`, `text` y `text_hash`. Para firmar, `POST …/consents` lleva los mismos datos más `text_hash`, `signature` (PNG como `data:image/png;base64,…`) y `confirmed: true`. Si el texto cambió desde que se leyó, responde `422`.

```json
{
  "data": {
    "type": "consents",
    "id": "5",
    "attributes": {
      "kind": "procedure", "title": "Procedimiento: Toxina botulínica", "signed_on": "2026-12-22",
      "captured_by_name": "Adriana Belmonte", "text": "Consentimiento informado…", "signature": "data:image/png;base64,…"
    }
  }
}
```

La lista no trae `text` ni `signature`.

**Fotos.** Una por sesión, momento (`before`, `after`) y ángulo (`front`, `left`, `right`). Exige que el paciente haya firmado el consentimiento de fotografías; si no, responde `422`. `image` es un JPEG de hasta 2000 px por lado; se vuelve a escribir sin los metadatos del teléfono. `replaces` lleva el id de la foto que se reemplaza, o `null` si no había; si alguien la cambió mientras tanto, responde `422`.

```json
{ "data": { "type": "session-photos", "attributes": { "image": "data:image/jpeg;base64,…", "replaces": null } } }
```

Cada foto trae `session_id`, `moment`, `angle`, `uploaded_by_name` y `url`, un enlace firmado que caduca a los 15 minutos.

### Especialistas

| Método | Ruta | Permiso |
|--------|------|---------|
| `GET` | `/api/specialists` | `clients.view` o `appointments.view` |
| `GET` | `/api/clients/{client}/specialist-changes` | `clients.view` |
| `POST` | `/api/clients/{client}/specialist-changes` | `clients.update` |

La lista trae a quienes tienen perfil de especialista y acceso activo, por nombre. El id de una especialista es el de su usuario.

Cada una trae `patients`: cuántas pacientes tiene a cargo.

`POST /api/clients/{client}/specialist-changes` (`"specialist_id": null` la deja sin nadie a cargo):

```json
{ "data": { "type": "specialist-changes", "attributes": { "specialist_id": "3" } } }
```

Respuesta `201` (el historial devuelve una lista de estos, del más reciente al más antiguo):

```json
{
  "data": {
    "type": "specialist-changes",
    "id": "1",
    "attributes": { "from_name": null, "to_name": "Dra. Mariana Ortega", "moved_by_name": "Ana Torres", "moved_at": "2026-12-26T10:00:00+00:00" }
  },
  "links": { "self": "http://localhost:8000/api/clients/4/specialist-changes" }
}
```

### Agenda

| Método | Ruta | Permiso |
|--------|------|---------|
| `GET` | `/api/appointments?date=2026-12-29` | `appointments.view` |
| `POST` | `/api/appointments` | `appointments.create` |
| `PATCH` | `/api/appointments/{appointment}` | `appointments.update` |

`POST /api/appointments`:

```json
{ "data": { "type": "appointments", "attributes": { "client_id": "12", "service_id": "3", "specialist_id": "7", "date": "2026-12-29", "time": "11:00" } } }
```

Respuesta:

```json
{
  "data": {
    "type": "appointments",
    "id": "1",
    "attributes": {
      "date": "2026-12-29", "starts_at": "11:00", "ends_at": "11:45", "duration_minutes": 45, "price": 1400, "status": "pending",
      "client_id": "12", "client_name": "Ana López", "service_id": "3", "service_name": "Peeling químico", "area": "facial",
      "specialist_id": "7", "specialist_name": "Paola Ríos", "room": "Cabina 2", "can_view_client": true
    },
    "links": { "self": "http://localhost:8000/api/appointments/1" }
  },
  "links": { "self": "http://localhost:8000/api/appointments" }
}
```

- `can_view_client` dice si quien consulta puede abrir el expediente del paciente, con la misma regla que protege el expediente: `clients.view` y, para la especialista, el acceso temporal el día de la cita hasta que termina.
- Fecha y hora van en el reloj de la clínica (`CLINIC_TIMEZONE`). Abre de 9:00 a 18:00 en espacios de 15 minutos; cerrado los domingos; no se agenda en días pasados, ni hoy a una hora que ya pasó.
- La cita copia la duración y el precio del servicio: si el servicio cambia después, la cita conserva los suyos.
- La especialista debe atender el área del servicio, y no puede tener otra cita a esa hora; una cita «No asistió» (`no_show`) o cancelada (`cancelled`) libera su hora.
- Si el paciente no tiene especialista a cargo, queda a cargo de la de su primera cita y el cambio queda en su historial. Agendar con otra especialista no cambia a la que está a cargo.
- Estados: `pending` (Por confirmar), `confirmed`, `waiting`, `in_progress`, `finished`, `no_show`, `cancelled` (Cancelada). La lista del día no trae las canceladas. Una especialista ve solo sus citas.

`PATCH /api/appointments/{appointment}` cambia el estado o quién la atiende, no los dos a la vez:

```json
{ "data": { "type": "appointments", "id": "1", "attributes": { "status": "confirmed" } } }
```

```json
{ "data": { "type": "appointments", "id": "1", "attributes": { "specialist_id": "9" } } }
```

- El estado avanza un paso: `pending` → `confirmed` → `waiting` → `in_progress` → `finished`; `no_show` solo desde `pending` o `confirmed`; `cancelled` desde `pending`, `confirmed` o `waiting`, y la especialista no puede cancelar (403). Cualquier otro cambio responde 422.
- La especialista cambia mientras la cita está `pending`, `confirmed` o `waiting`, por otra que atienda el área del servicio y esté libre a esa hora. La especialista a cargo del paciente no cambia.
- Una especialista mueve solo sus propias citas (las de otras responden 404) y no puede reasignarlas (403).
- Mientras un paciente tiene una cita de hoy con una especialista que no está a su cargo, ella ve su expediente completo y puede escribir notas e historia clínica, hasta que la cita está Terminada, No asistió o Cancelada; no puede editar sus datos personales ni cambiar a la especialista a cargo (403). Una especialista solo agenda a los pacientes a su cargo.

`POST /api/appointments/{appointment}/reschedule` la mueve a otro día, hora y especialista:

```json
{ "data": { "type": "appointments", "id": "1", "attributes": { "date": "2026-12-30", "time": "16:00", "specialist_id": "9" } } }
```

- Solo mientras está `pending` o `confirmed` («Esta cita ya no se puede reagendar.»), con las reglas de agendar para el día, la hora y la especialista; su propia hora anterior no cuenta como choque.
- Vuelve a `pending` y conserva el servicio, la duración y el precio; la especialista a cargo del paciente no cambia.
- La especialista no puede reagendar (403).

### Servicios

| Método | Ruta | Permiso |
|--------|------|---------|
| `GET` | `/api/services` | `services.view` |
| `POST` | `/api/services` | `services.create` |
| `PATCH` | `/api/services/{service}` | `services.update` |

`POST /api/services`:

```json
{ "data": { "type": "services", "attributes": { "name": "Limpieza facial profunda", "area": "facial", "duration_minutes": 60, "price": 950 } } }
```

Respuesta:

```json
{
  "data": {
    "type": "services",
    "id": "1",
    "attributes": { "name": "Limpieza facial profunda", "area": "facial", "duration_minutes": 60, "price": 950, "is_active": true },
    "links": { "self": "http://localhost:8000/api/services/1" }
  },
  "links": { "self": "http://localhost:8000/api/services" }
}
```

La duración va de 15 a 240 minutos, de 5 en 5; el precio va en pesos y acepta centavos (`900.5`); el nombre no se repite, sin importar mayúsculas ni acentos. Para apagar un servicio basta `{ "is_active": false }`; no se borran.

### Inventario

| Método | Ruta | Permiso |
|--------|------|---------|
| `GET` | `/api/inventory-items` | `inventory.view` |
| `POST` | `/api/inventory-items` | `inventory.create` |
| `PATCH` | `/api/inventory-items/{item}` | `inventory.update` |
| `POST` | `/api/inventory-items/{item}/movements` | `inventory.update` |

Un artículo tiene `name`, `type` (`injectable`, `cabin` o `retail`), `unit`, `minimum` y, si se vende, `price` en pesos. Trae además `revision`; `stock`, el total, y `lots`, los lotes con existencia: primero el que caduca antes.

`POST /api/inventory-items/{item}/movements` responde con el artículo como queda:

```json
{
  "data": {
    "type": "inventory-movements",
    "attributes": { "direction": "in", "quantity": 6, "reason": "purchase", "revision": 3, "lot": "L-2350", "expires_on": "2027-10-01" }
  }
}
```

- `revision` es la del artículo que se veía en pantalla; sube con cada movimiento. Si ya cambió, responde 422 y no registra nada: así dos personas a la vez, o un reintento, no cuentan dos veces.
- Entradas (`in`): motivo `purchase` o `recount`; `lot` y `expires_on` son opcionales, pero una caducidad necesita su lote. Un lote conserva su caducidad mientras le quede existencia; vacío, acepta otra, por si se escribió mal.
- Salidas (`out`): motivo `cabin_use`, `waste` o `expired`, y `lot_id` en lugar de `lot`.

### Caja

| Método | Ruta | Permiso |
|--------|------|---------|
| `GET` | `/api/cash-registers/current` | `sales.view` |
| `POST` | `/api/cash-registers` | `sales.create` |
| `POST` | `/api/cash-registers/{register}/closing` | `sales.create` |

La primera trae la caja abierta, o `data: null` si no hay. `POST` la abre con `{ "opening_cash": 2000 }`, en pesos y desde cero. Solo hay una abierta a la vez: si ya lo está, responde 422 en `register`. `opened_on` y `opened_at` van en la hora de la clínica. `totals` suma lo cobrado por forma de pago, sin las ventas canceladas, y `expected_cash` es el fondo más el efectivo.

Para cerrarla se envía un documento `cash-register-closings` con `counted_cash`, el efectivo contado, y `expected_cash`, el que se veía en pantalla. Si este ya cambió porque se cobró o canceló una venta, responde 422 y no cierra.

### Ventas

| Método | Ruta | Permiso |
|--------|------|---------|
| `GET` | `/api/sales` | `sales.view` |
| `GET` | `/api/sale-options` | `sales.create` |
| `POST` | `/api/sales` | `sales.create` |
| `POST` | `/api/sales/{sale}/cancellation` | `sales.delete` |

`GET /api/sales` trae las ventas de hoy, o las de `?filter[date]=2026-12-29`; `sale-options`, los servicios activos y los productos con precio y existencia vigente. Para cobrar hace falta una caja abierta:

```json
{
  "data": {
    "type": "sales",
    "attributes": {
      "key": "0b9f6a52-6f0e-4c55-9d5e-3c1c8d6a7f10",
      "client_id": "12",
      "payment_method": "card",
      "discount_percent": 10,
      "total": 6517.35,
      "lines": [{ "service_id": "3", "quantity": 1 }, { "item_id": "7", "quantity": 3 }]
    }
  }
}
```

- `key` es un UUID que la pantalla crea para cada venta. Enviar la misma venta otra vez responde 200 con la ya cobrada; una distinta con la misma clave, 422.
- `total` es el que se veía en pantalla: si un precio cambió, responde 422 y no cobra.
- `payment_method`: `card`, `cash` o `transfer`. `discount_percent`: 0, 5, 10 o 15.
- Si falta existencia, el error viene en cada línea (`/data/attributes/lines/1`) y no se cobra nada.

Para cancelar se envía un documento `sale-cancellations` con `reason`, mientras siga abierta la caja en la que se cobró. La venta sigue en la lista, con `cancellation` (quién, cuándo y por qué), y sus productos vuelven a los lotes de los que salieron.

### Historia clínica

| Método | Ruta | Permiso |
|--------|------|---------|
| `GET` | `/api/clients/{client}/clinical-history` | `records.view` |
| `PUT` | `/api/clients/{client}/clinical-history` | `records.create`, y `records.update` si ya está completa |

Guardar el avance (las respuestas pueden estar incompletas o vacías):

```json
{ "data": { "type": "clinical-histories", "attributes": { "complete": false, "answers": { "reason": "Manchas en las mejillas" } } } }
```

Completar con la firma:

```json
{
  "data": {
    "type": "clinical-histories",
    "attributes": { "complete": true, "confirmed": true, "signature": "data:image/png;base64,…", "answers": { "…": "todas las secciones" } }
  }
}
```

Respuesta `200` (sin historia, `GET` responde `{ "data": null }`):

```json
{
  "data": {
    "type": "clinical-histories",
    "id": "3",
    "attributes": { "status": "complete", "answers": { "…": "…" }, "signed": true, "captured_by": "Claudia Mena", "completed_on": "2026-12-24" }
  }
}
```

## Flujos

- **Invitación**: Administración invita → llega un correo con un enlace a `/invitacion` → la persona crea su contraseña con `POST /api/invitations/accept` → ya puede iniciar sesión.
- **Historia clínica**: se captura sección por sección y se guarda como avance → en la revisión, el paciente lee el resumen, firma y confirma → se guarda completa.
