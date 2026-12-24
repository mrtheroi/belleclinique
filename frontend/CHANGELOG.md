# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/),
y este proyecto sigue [Semantic Versioning](https://semver.org/lang/es/).

## [0.2.0] - 2026-12-24

### Agregado

- **Clientes** (`/clientes`): Lista con las columnas del diseño, búsqueda y alta de cliente
  - Formulario con los datos personales de la historia clínica, sexo y pregunta de alergias
  - Teléfono con máscara y máximo 10 dígitos; edad calculada desde la fecha de nacimiento
  - Diálogo de datos personales, con edición para quien tiene `clients.update`
- **Expediente** (`/clientes/$clientId`): Ficha del cliente con el acceso a la historia clínica
- **Notas de evolución**: Escribir y leer notas en el expediente, según los permisos de expedientes

### Corregido

- **Guardados lentos**: Mientras se guarda un cliente, el formulario se bloquea y el diálogo de edición no se puede cerrar
- **Notas**: Lo que se escribe mientras se guarda una nota ya no se pierde
- **Error al cargar notas**: Se muestra «No pudimos cargar las notas.» con «Reintentar»

---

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
