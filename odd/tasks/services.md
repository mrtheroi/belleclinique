# Feature: services

Objective: an administrable catalog of services (name, area, duration, price) that the agenda and sales will use. Second step of specialists → services → agenda.
Branch: one small PR to `main` per task. Runners: `vendor/bin/pest`, `npx vitest run`.

## Specs

- **S1 Administrable catalog.** "administrable porfvaor"; "si, haz primero el catálogo de servicios". A service has a name (unique, ignoring case and accents), an area (`facial`, `injectable`, `body`, the same areas as specialists), a duration in minutes (15 to 240, in steps of 5) and a price in pesos (0 or more). Services are not deleted: they are switched off and on.
- **S2 List, as in the design.** Title «Servicios», subtitle «N activos de M», search «Buscar servicio», tabs «Todos» and one per area with its count («Faciales (4)»), columns «Servicio», «Área», «Duración» («60 min»), «Precio» («$950»), «Estado» («Activo»/«Inactivo» with a switch for whoever can edit). Empty states: «Ningún servicio coincide con “X”.» and «Todavía no hay servicios en esta área.» Notices: «X ya se puede agendar» (switched on) and «X ya no se ofrece.» (switched off).
- **S3 New and edit dialog, as in the design.** «Nuevo servicio» («Aparecerá en la Agenda y en Ventas.») and «Editar servicio» («Las citas ya agendadas conservan su duración y su precio.»), fields «Nombre», «Área» («Elige un área»), «Duración (minutos)» (60 by default), «Precio (pesos)»; hint «Ninguna especialista atiende esta área todavía.»; errors «Escribe el nombre del servicio.», «Ya hay un servicio con ese nombre.», «Elige un área.», «De 15 a 240 minutos, de 5 en 5.», «Escribe el precio.»; buttons «Guardar servicio» / «Guardar cambios»; notices «X ya se puede agendar» / «Servicio actualizado».
- **S4 Permission.** A new module «Servicios» («Catálogo, duración y precios») on the Roles screen with view, create and update (no delete, as in the design). Menu entry «Servicios» in the «Configuración» group.
- **S5 Sample services by seeder.** "agrega con un seeder los 10 del ejemplo". A seeder adds the design's ten services: Limpieza facial profunda (facial, 60 min, $950), Hidratación facial (facial, 45, $1,200), Peeling químico (facial, 45, $1,400), Microneedling (facial, 60, $2,200), Toxina botulínica (injectable, 30, $4,500), Relleno de labios (injectable, 45, $5,800), Valoración médica (injectable, 30, $500), Masaje reductivo (body, 60, $850), Radiofrecuencia corporal (body, 60, $1,300), Drenaje linfático (body, 60, $900). Running it twice adds nothing twice.
- **S6 Release.** Version, changelogs and approved README changes per PR.

Out of scope: appointments keeping their duration and price when a service changes, and the count of booked appointments in «X ya no se ofrece.» — both come with the agenda.

## Tasks

| ID | Specs | Route | Status | Evidence |
|----|-------|-------|--------|----------|
| T1 | S1, S4, S5 | inline | API PR #21 (0.14.0), seeder in its own PR (0.15.0) | backend: `services` table, `GET /api/services` (`services.view`), `POST` (`services.create`), `PATCH /api/services/{service}` (`services.update`, also `is_active`); price stored in cents; permissions module `services`; `ServiceSeeder` with the ten sample services |
| T2 | S2, S4 | inline | done (PR #23, 0.16.0) | frontend: Servicios page (list, tabs, search, switch, notices) and the menu entry |
| T3 | S3 | inline | done (e9befce; 0.17.0) | frontend: «Nuevo servicio» / «Editar servicio» dialog |

## Log

- **L1 (2026-12-27, user):** "espera espera no que ibamos a trabajar en la agenda" → the agenda needs the catalog (each appointment takes its duration and price from a service); proposed a small catalog first. User: "si, haz primero el catálogo de servicios". The seed question («¿Cargo esos 10 servicios de ejemplo…?») was not answered: S5 is an assumption.
- **L2 (2026-12-27, user):** "agrega con un seeder los 10 del ejemplo" — S5 rewritten: the ten sample services come from a seeder.
- **L3 (2026-12-27):** T1 done. RED seen for the list, adding, each message, the limits (10, 245, 32, 30.5 minutes; −1, 10.555 and 1,000,000.01 pesos), the unique name, editing, keeping its own name, the switch and the seeder. Guards checked by breaking them: a role with only `services.view` cannot add or edit (granting create or update in Roles also grants view, so the first test could not tell). The seeder sets `search_name` itself because `DatabaseSeeder` runs without model events (breaking it fails the test). Assumed copy, never shown in the UI: «Elige si se ofrece o no.» for a switch that is neither on nor off. Pest 459/459, Larastan 0.
- **L4 (2026-12-27):** T2 done. RED seen for the menu entry, the list, search, tabs, empty states, the switch and its notices; the save-failure notice checked by removing its handler. Name button and «Nuevo servicio» come with T3. Vitest 170/170, tsc and oxlint clean.
- **L5 (2026-12-27):** T3 done. RED seen for adding, the general failure, correcting from the name and the specialist hint; field errors, permissions, the tab area and not asking for specialists without `clients.view` checked by breaking the code. The hint needs `clients.view` because `/api/specialists` does. Vitest 179/179, tsc and oxlint clean. Catalog complete; next is the agenda.
