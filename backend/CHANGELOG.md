# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/),
y este proyecto sigue [Semantic Versioning](https://semver.org/lang/es/).

## [0.1.0] - 2026-12-24

### Agregado

- **Acceso**: Inicio y cierre de sesión con Sanctum SPA (cookie de sesión y CSRF)
  - `POST /api/login`, `POST /api/logout`, `GET /api/me`
  - El usuario actual incluye su rol y sus permisos
  - Seeder del administrador inicial a partir de `CLINIC_ADMIN_NAME`, `CLINIC_ADMIN_EMAIL` y `CLINIC_ADMIN_PASSWORD`
- **Usuarios**: Alta por invitación, cambio de rol y de acceso
  - `GET /api/users` paginado, con `meta.active` (personas con acceso)
  - `POST /api/users` envía la invitación por correo; `POST /api/users/{user}/invitation` la reenvía
  - `POST /api/invitations/accept` crea la contraseña desde el enlace del correo
  - `GET /api/users/{user}`, `PATCH /api/users/{user}` (rol y acceso; nadie puede quitarse el acceso ni el rol a sí mismo)
  - Correo de invitación con la marca Belle Clinique, enviado con Resend
- **Roles y permisos**: Permisos por rol, con cuatro acciones por módulo (ver, crear, editar, eliminar)
  - `GET /api/roles`, `GET /api/roles/{role}` (con el número de personas en cada rol)
  - `PUT` y `DELETE /api/roles/{role}/permissions/{permission}`
  - `GET /api/permissions` con el catálogo de permisos
  - Administración siempre tiene acceso completo y no se puede editar
- **JSON:API**: Todo el contrato sigue la especificación JSON:API
  - Peticiones como documentos `data.type` / `data.attributes`
  - Recursos con `links.self` y relación `roles` mediante `?include=roles`
  - Paginación con `page[number]` y `page[size]`, `meta.page` y `links`
  - Errores como documentos de error con `source.pointer`

### Seguridad

- **Bloqueo de intentos**: Tras tres intentos fallidos el acceso se bloquea un minuto por correo e IP
- **Sesiones**: Una cuenta suspendida pierde el acceso aunque tenga la sesión abierta
- **Correos sin mayúsculas**: El inicio de sesión no distingue mayúsculas en el correo
- **Errores 404**: No revelan el nombre interno de los modelos
