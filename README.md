# Belle Clinique

Sistema modular para la clínica Belle Clinique, de una sola sucursal: usuarios, roles y permisos, clientes y notas de evolución. Después vendrán la historia clínica, agenda, ventas, inventario y reportes.

## Estructura del repositorio

```
belleclinique/
├── backend/                 # API en Laravel 13 / PHP 8.4 (ver backend/README.md)
├── frontend/                # SPA en React 19 + TypeScript (ver frontend/README.md)
└── odd/tasks/               # Especificación y bitácora de cada feature
```

## Cómo funciona

- El frontend habla con el backend por **JSON:API**, con sesión de **Sanctum SPA** (cookie y CSRF, sin tokens).
- En desarrollo, Vite manda `/api` y `/sanctum` al backend, así que los dos comparten origen.
- Base de datos: PostgreSQL. Las pruebas del backend corren en SQLite en memoria.

## Arranque rápido

1. Backend: configura `backend/.env`, migra, siembra el administrador y levanta el servidor (ver [backend/README.md](backend/README.md)).
2. Frontend: `npm install` y `npm run dev` en `frontend/` (ver [frontend/README.md](frontend/README.md)).
3. Entra en `http://localhost:5173` con el correo y la contraseña de `CLINIC_ADMIN_*`.

## Versiones

Backend y frontend siguen [Semantic Versioning](https://semver.org/lang/es/) y llevan la misma versión. Cada uno tiene su `CHANGELOG.md`. Versión actual: **0.2.0**.
