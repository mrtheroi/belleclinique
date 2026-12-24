# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/),
y este proyecto sigue [Semantic Versioning](https://semver.org/lang/es/).

## [0.1.0] - 2026-12-24

### Agregado

- **Base de la aplicación**: React 19, TypeScript estricto, TanStack Router y Query, shadcn/ui, Tailwind 4 y Zod
  - Diseño de Belle Clinique: colores, tipografía Jost y menú lateral flotante
  - Pantalla de reintento cuando no se puede conectar con el sistema
- **Acceso**: Pantalla de inicio de sesión (`/login`) y cierre de sesión desde el menú de la cuenta
  - Las rutas internas mandan al login a quien no tiene sesión
  - Mensaje del bloqueo tras tres intentos fallidos
- **Menú por permisos**: Cada persona solo ve los módulos que su rol puede ver
  - Los permisos se actualizan al volver a la ventana, sin recargar
- **Usuarios** (`/usuarios`): Lista paginada, invitación por correo, reenvío de invitación, cambio de rol y de acceso
- **Invitación** (`/invitacion`): Página para crear la contraseña desde el correo
- **Roles y permisos** (`/roles`): Tabla de permisos por rol y módulo, con cambios inmediatos que se guardan en orden
- **JSON:API**: Cliente de la API que lee y escribe documentos JSON:API, incluidos los errores de validación

### Seguridad

- **Cambio de cuenta**: Al cerrar sesión, o cuando la sesión vence, se borra del navegador todo lo que vio la cuenta anterior
