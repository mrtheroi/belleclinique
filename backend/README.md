# Belle Clinique — Backend

API de Belle Clinique en Laravel 13 / PHP 8.4, con una capa de servicios organizada por módulo. Versión **0.1.0** (`config/api.php`, ver [CHANGELOG.md](CHANGELOG.md)).

## Requisitos

- PHP 8.4 y Composer
- PostgreSQL (en la nube; no se levanta localmente)

## Configuración

Copia `.env.example` a `.env` y llena estas variables (los valores nunca se suben al repositorio):

| Variable | Para qué sirve |
|----------|----------------|
| `APP_KEY` | Llave de cifrado (`php artisan key:generate`) |
| `APP_URL` | URL del backend, por ejemplo `http://localhost:8000` |
| `FRONTEND_URL` | URL del frontend; se usa en el enlace de las invitaciones |
| `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Conexión a PostgreSQL |
| `SANCTUM_STATEFUL_DOMAINS` | Dominio del frontend, por ejemplo `localhost:5173` (no lo dejes vacío) |
| `SESSION_DOMAIN` | Dominio de la cookie de sesión |
| `MAIL_MAILER`, `RESEND_API_KEY`, `MAIL_FROM_ADDRESS` | Envío de correos con Resend |
| `CLINIC_ADMIN_NAME`, `CLINIC_ADMIN_EMAIL`, `CLINIC_ADMIN_PASSWORD` | Administrador inicial que crea el seeder |
| `API_VERSION` | Sobrescribe la versión de la API (opcional) |

## Puesta en marcha

```bash
composer install
php artisan migrate             # incluye los roles Administración y Asistente
php artisan db:seed            # crea el administrador inicial con CLINIC_ADMIN_*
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
│       ├── Resource.php                     # Recurso JSON:API con links.self
│       └── ResourceCollection.php           # Colección con meta.page y links de paginación
├── Models/
│   └── User.php                             # Persona del personal de la clínica
└── Modules/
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
    └── Users/
        ├── Enums/
        │   └── Role.php                     # Administración o Asistente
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

Respuesta de `GET /api/users`:

```json
{
  "data": [
    {
      "type": "users",
      "id": "2",
      "attributes": { "name": "Claudia Mena", "email": "claudia@belleclinique.mx", "status": "invited", "is_active": true, "last_login_at": null },
      "relationships": { "roles": { "data": [{ "type": "roles", "id": "2" }] } },
      "links": { "self": "http://localhost:8000/api/users/2" }
    }
  ],
  "meta": { "page": { "current_page": 1, "per_page": 25, "from": 1, "to": 1, "total": 1, "last_page": 1 }, "active": 1 },
  "links": { "first": "…", "last": "…", "prev": null, "next": null }
}
```

`PATCH /api/users/{user}`

```json
{ "data": { "type": "users", "id": "2", "attributes": { "role": "Administración", "is_active": false } } }
```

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

## Flujos

- **Invitación**: Administración invita → llega un correo con un enlace a `/invitacion` → la persona crea su contraseña con `POST /api/invitations/accept` → ya puede iniciar sesión.
