# Foundation: monorepo, authentication, users, roles and permissions

Objective: bootstrap the Belle Clinique monorepo and deliver authentication, user management and per-role permissions.
Branch: `feat/foundation` · Delivery: ask-on-risk · Test runners: Pest (backend), Vitest + Testing Library (frontend).

## Specs

- **S1 — Monorepo and stack.** One repository with `backend/` and `frontend/` ("hagamos un solo repositorio ... ocupemos uno solo para ambos backend/ y frontend/").
  - Backend: Laravel API using a service layer organized by module ("podríamos hacer todas estas APIs bajo un service layer"), PostgreSQL ("vamos a ocupar postgres"), `declare(strict_types=1)` and Larastan.
  - Frontend: React + TypeScript strict ("necesitamos que este tupado fuertemente"), TanStack Router + Query, shadcn/ui, Tailwind, Zod validating every API response.
  - Single clinic, single branch: no branch/tenant scoping ("bella clinique es una clinica con una sola sucursal").
  - Acceptance: both apps boot; `pest`, `larastan`, `vitest` and `tsc --noEmit` run green on the empty skeleton.
- **S2 — Authentication.** Laravel Sanctum SPA cookie auth ("vamos con sanctum"); no Passport.
  - Endpoints: login, logout, current user (`/me`).
  - Assumption: login with email + password.
  - Assumption: a deactivated user cannot log in.
  - Login attempts are limited: "por ahora creoq ue debemos dejar tres intentos porfvaor". Assumptions: only failed attempts count; key is email + IP; after 3 failures login is locked for 60 s (429), even with the right password; a successful login resets the counter. Frontend message: "Hiciste tres intentos fallidos. Espera un minuto e inténtalo de nuevo."
  - Frontend: login page; protected routes redirect unauthenticated users to login.
- **S3 — Roles.** "habra un administrador y un asistente, el administrador tendrá acceso a todo, y el sistente va a tener aceeso restingido".
  - Administrator is granted every ability (`Gate::before`), including abilities of modules added later.
  - Assistant has no permissions by default.
- **S4 — Per-role permissions.** Permissions are assigned to roles, not to individual users: "mira estaba pensando y que sea por rol, ya definiremos mas adelante los permisos de cada rol" (supersedes the per-assistant decision, see L12). Matches the design: "Cada casilla cambia al momento el menú y los botones de ese rol".
  - Each module has four permissions: ver, crear, editar, eliminar, named `module.view`, `module.create`, `module.update`, `module.delete` (e.g. `clients.view`); each module registers its own.
  - Only the administrator can view the permission catalog and grant/revoke permissions of a role; the Administrator role itself is not editable (always full access).
  - Removing "ver" from a role removes that module's other permissions too ("Quitar «Ver» quita lo demás").
  - Protected endpoints reject (403) a user whose role lacks the permission.
  - The concrete permission set of each role is defined later by the user.
  - Frontend: roles screen (PantallaRoles) with checkboxes per module and permission for the selected role.
- **S5 — User management (assumption, proposed and not objected).** The administrator can create, list, edit and deactivate users (administrator or assistant). Only the administrator can manage users.
  - From the design: "Suspender el acceso conserva la cuenta y su historial. Nadie puede quitarse el acceso a sí mismo." — deactivation keeps the account; an administrator cannot deactivate themself.
  - Assumption: deactivating a user also ends their current sessions (requests from an already logged-in deactivated user get 401).
- **S6 — Initial administrator (assumption).** A seeder creates the first administrator from environment values.
- **S7 — App shell.** "si, arranca con la base del front porfavor" (proposal accepted: "Menú lateral con los módulos del diseño ... Barra superior con tu nombre y un botón para cerrar sesión ... Una página vacía para cada módulo").
  - Sidebar from the design (`MODULOS`): groups "Operación" (Inicio, Agenda, Clientes, Expedientes), "Negocio" (Ventas y caja, Inventario, Reportes), "Configuración" (Usuarios, Roles y permisos); emblem + name at the top, emblem only when collapsed; trigger "Mostrar u ocultar menú".
  - The design has no top bar: the user's name and the user menu sit in the sidebar footer, so «Cerrar sesión» lives there (deviation from the accepted proposal, follows the design).
  - Each module has its own protected route with its title (`page-title`) and an empty-state placeholder; unauthenticated visitors are redirected to login.
  - «Cerrar sesión» calls the logout endpoint and returns to the login screen.
  - Assumption: until T6 every module shows for every user (no permission filtering yet).

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1 | inline | done (pest 2/2, larastan max 0 errors) | see L5 |
| T2 | S1 | inline | done (RED: heading not found → GREEN vitest 1/1; tsc strict 0; oxlint 0) | see L7 |
| T3 | S2, S6 | inline · Risk item 2 (auth) → independent verifier | done, verified PASS S2/S6 (pest 18/18, larastan 0) | see L8 |
| T4 | S2 | inline | done (vitest 5/5, pest 19/19, e2e via Vite proxy) | see L14 |
| T5 | S5 | inline · Risk item 2 (permissions) → independent verifier | pending | — |
| T6 | S3, S4 | inline · Risk item 2 (permissions) → independent verifier | pending | — |
| T7 | S4, S5 | inline | pending | — |
| T8 | S7 | inline | done (vitest 12/12, tsc 0, oxlint 0 errors) | see L21 |

- T1: backend skeleton — Laravel in `backend/`, PostgreSQL, Sanctum SPA config, Pest, Larastan, module folder convention.
- T2: frontend skeleton — Vite React TS strict, Tailwind, shadcn/ui, TanStack Router + Query, Zod, Vitest, ESLint (no `any`).
- T3: auth API — login, logout, `/me`, inactive-user rejection, initial admin seeder.
- T4: auth UI — login page, session bootstrap, protected routes; Vite dev proxy for `/api` and `/sanctum` so the SPA is same-origin in development.
- T5: users API — create, list, edit, deactivate; admin only; `EnsureUserIsActive` middleware on the `auth:sanctum` group.
- T6: roles & permissions API — admin `Gate::before`, permission catalog, grant/revoke per role (ver removes the rest), 403 enforcement.
- T7: users & permissions UI.
- T8: app shell — sidebar layout, module routes with placeholders, logout from the user menu.

## Log

- **L1 (2026-12-22, user's original request):** "Hola buenas tardes vamos a trabajar en un proyecto bastante interesante, vamos a trabajar en un proyecto para bella clinique, este proyecto es un sistema completo modular donde vamos a tener diferentes modulos, como por ejemplo, usuarios administradores, clientes, inventario, agenda, pagos, reportes,roles y permisos,  entre otros que vamos a ir viendo en el camimo, es necesario que vayamos viendo de que forma empezar, las tecnologias que quiero que ocupes será, laravle para el backend y react vanilla con tanqstank para el frontend, el front con shdcdn para no hacer todo desde cero y taildwind que me gusta mucho, ¿Como vez? que necesitas para que kpodamos empezar con el ODD"
- **L2 (2026-12-22):** Decisions: service layer (no hexagonal), PostgreSQL, monorepo, single branch, TypeScript strict, Sanctum SPA. Roles: administrator (all) + assistant (restricted, permissions assigned per assistant individually).
- **L3 (2026-12-22):** Module order agreed as proposal: foundation → clients → agenda → payments → inventory → reports. Next: user approves specs, then `git init` + T1.
- **L4 (2026-12-22, user):** "igual si en algun momento cambia esta parte te confirmo vale, pero por ahora va asi" — S2/S5/S6 assumptions approved.
- **L5 (2026-12-22, user):** "no levantes postgress por que tengo un docker en la nube y ese usaremos" — no local Postgres; dev DB is the user's cloud Postgres, configured by the user in `backend/.env` (agent cannot read/edit `.env*`). T1: Laravel 13.49 skeleton, `install:api` (Sanctum), `statefulApi()`, Pest 5, Larastan level max, `strict_types` in `app/`, `app/Modules/`. Tests still run on SQLite in memory: pending decision.
- **L6 (2026-12-22, user):** "sqlite" — tests keep running on SQLite in memory (`phpunit.xml`); risk accepted: Postgres-specific behavior is not covered by tests.
- **L7 (2026-12-22):** T2 — Vite 8 + React 19 + TypeScript 7 (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), Tailwind 4, shadcn/ui (base-nova, neutral), TanStack Router (file routes) + Query, Zod, Vitest + Testing Library. Linter is oxlint (shipped by Vite template) with `typescript/no-explicit-any: error` instead of ESLint. `fsevents` install script left unapproved (optional).
- **L8 (2026-12-22):** T3 TDD cycles (RED reason → GREEN): login 404→200; invalid credentials 500→422 `auth.failed`; inactive user 200→422 (same generic message, no account enumeration); `/me` 404→200/401; logout 404→204/401; `InitialAdminSeeder` missing class→created via `firstOrCreate` from `config/clinic.php` (`CLINIC_ADMIN_NAME`, `CLINIC_ADMIN_EMAIL`, `CLINIC_ADMIN_PASSWORD`). Removed Laravel's sample `/api/user` route and the sample "Test User" seeding. Not covered: seeder with missing env values (fails via `config()->string`), login rate limiting (not in specs).
- **L9 (2026-12-22):** Independent verifier on f2a3d48: S2 PASS, S6 PASS, no blockers. Probes added as regression tests (unknown email generic message, session regenerated on login, password hidden, logout rotates session id + CSRF token). Finding fixed (RED: exception not thrown → GREEN): seeder rejects empty/invalid email and empty password. Findings routed: deactivated user keeps an existing session → T5 (S5 assumption added); cross-origin cookies need Vite proxy or CORS → T4; login rate limiting → open recommendation for the user.
- **L10 (2026-12-22, user):** "dejame que cree el repo para esto, ahora fijate que me estoy guiando de claude designe para que nos de los muckups del front vale." — user creates the remote repository; UI tasks (T4 UI part, T7) wait for Claude Design mockups.
- **L11 (2026-12-23):** Reviewed Claude Design system artifact "Belle Clinique" (screens: Acceso, Inicio, Agenda, Clientes, Expediente, Historia, Ventas, Inventario, Reportes, Usuarios, Roles; tokens.json; Hanken Grotesk; shadcn New York/Radix + Tailwind 4; Lucide). Findings vs specs: (a) CONFLICT with S4 — design assigns permissions per role ("Cada casilla cambia al momento el menú y los botones de ese rol", "Ver como Asistente") while S4 says per assistant; awaiting user decision. (b) Permissions: four per module — ver, crear, editar, eliminar; without "ver" the module disappears from the menu. (c) Users: "Suspender el acceso conserva la cuenta y su historial. Nadie puede quitarse el acceso a sí mismo." (d) Specialists are agenda resources, not users. (e) Name in design and repo is "Belle Clinique", not "Bella". (f) shadcn was initialized as base-nova; design expects New York (Radix) — re-init needed in T4.
- **L12 (2026-12-23, user):** "mira estaba pensando y que sea por rol, ya definiremos mas adelante los permisos de cada rol asi no habra problema de nada va!" — S4 rewritten to per-role permissions; T6 reopened in scope accordingly (still pending).
- **L13 (2026-12-23, user):** "sí, es Belle Clinique" — clinic name is Belle Clinique. Frontend heading fixed (RED: heading not found → GREEN). Local folder and Laravel/npm package names stay `bellaclinique`/`backend`/`frontend` (not user-facing).
- **L14 (2026-12-23):** T4 — design applied first (87b9a54: tokens.json → CSS vars, Hanken Grotesk, radii, shadcn re-init on Radix "vega" preset ≈ New York, solid focus ring, visible outline border, brand PNGs extracted from the design bundle). Auth UI TDD (RED reason → GREEN): visitor without session on `/` → no "Entrar" button → redirect to `/login`; valid login → no submit → CSRF cookie then POST `/api/login`, lands on `/`; 422 → no message → "El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo." under Correo with `aria-invalid`; other failures → no message → "No pudimos conectar con el sistema. Inténtalo de nuevo en unos minutos." Backend: Vite origin not stateful (500 "Session store not set") → added `localhost:5173`/`127.0.0.1:5173` to Sanctum default stateful list (only applies when `SANCTUM_STATEFUL_DOMAINS` is unset in `.env`). Vite dev proxy for `/api` and `/sanctum` (target `BACKEND_URL` or `http://localhost:8000`) — not unit-testable; verified end to end against a scratch SQLite DB: csrf 204, login 200, me 200, logout 204, me 401, login without CSRF 419. Note: `php artisan serve` does not pass shell env vars to its child server. Not covered: visual check in a browser; authenticated user visiting `/login` is not redirected; no logout button yet (layout comes with T7).
- **L15 (2026-12-23, user):** "por ahora creoq ue debemos dejar tres intentos porfvaor" — login throttle added to S2. TDD: 4th attempt 200 → 429 via `RateLimiter` in `AuthService` (3 failures, 60 s, key email|ip); reset-after-success test proven RED by temporarily removing `RateLimiter::clear()` (it had been written ahead of its test) then restored; per-email and lockout-expiry tests pinned. Frontend: 429 fell into the generic connection message → now shows its own message under Correo. Pest 23/23, Vitest 6/6, Larastan 0.
- **L16 (2026-12-23):** Independent verifier on ee9c05a: PARTIAL — B1: lock ended 60 s after the FIRST failure (`RateLimiter::hit` decay starts at first hit), not after the third. Fix (RED: probe P5 got 200 → GREEN 429): separate `login-lockout` key set when the 3rd failure lands, attempts counter cleared then. Verifier probes P1 (casing/spaces), P3 (inactive user counts), P4 (other IP not blocked), P6 (attempts while locked do not extend it) added as regression tests. Pest 28/28, Larastan 0. Open, non-blocking: (1) TOCTOU — a burst of concurrent requests can exceed 3 guesses (same as Laravel's ThrottlesLogins); (2) configure `trustProxies` at deploy time or the IP in the key collapses to the proxy IP; (3) unknown-email timing can reveal account existence (pre-existing); (4) 429 body message is English (frontend ignores it).
- **L17 (2026-12-23, user):** reported "Something went wrong! ... API request failed with status 502" opening `/` with the backend down (Vite proxy 502 on `/api/me`). Reproduced in a test (RED: raw TanStack error shown) → root `errorComponent` `SystemUnavailable` with the shared message and a "Reintentar" button that calls `router.invalidate()` (GREEN). Vitest 7/7.
- **L18 (2026-12-23, user):** "ok eso apenas lo voy a hacer asi que guarda todo hasta aqui y continuamos mas tarde porfvaor" — session paused. Next step on resume:
  1. Open question for T5: invitations by email (design: "Invitar usuario", "Recibirá un correo para crear su contraseña.", "Invitación pendiente") vs. an initial password typed by the administrator.
  2. User will configure `backend/.env` (cloud Postgres, `CLINIC_ADMIN_*`, `SANCTUM_STATEFUL_DOMAINS` incl. `localhost:5173` if set) and run `migrate`, `db:seed`, `serve` to log in.
  3. Then T5 (starts by installing `spatie/laravel-permission` with roles Administración/Asistente), T6, T7.
  Also pending: push/PR (`main` has no commits yet; remote `origin` = github.com/mrtheroi/belleclinique, nothing pushed); `.idea/` and `.atl/` untracked (suggest `.gitignore` for `.idea/`).
- **L19 (2026-12-23, user):** "ya esta conectada la base de datos al ambiente ahora si continua para que peuda hacer una prueba porfvaor". The configured cloud DB held another system's tables (facturas, pagos, gastos, n8n…); user: "esta bien por que esa base la podemos dejar limpia porfvaor" → `migrate:fresh --force`, then seeded the admin. Login verified by the user: "ya pude entrar, funciona".
- **L20 (2026-12-23, user):** "perfecto pero no hay nada en el front asi que valdría la pena que lo podamos empezar a armar para que sea vea algo no crees? o continuamos con la T5?" → proposal accepted: "si, arranca con la base del front porfavor". Added S7/T8. T5 question (invitations vs. initial password) still open.
- **L21 (2026-12-23):** T8 TDD (RED reason → GREEN): menu with groups → no "Módulos" navigation → shadcn Sidebar (`collapsible="icon"`) from `MODULE_GROUPS`, pathless protected layout `_app` (guard moved from `/`), one placeholder route per module («Este módulo todavía está en construcción.»); home title → "Inicio" not found → Inicio placeholder (login test landing expectation updated accordingly); current module → `data-active` missing → `useMatchRoute` + shadcn fix `data-active={isActive || undefined}` (generated code emitted `data-active="false"`, which Tailwind's `data-active:` matches, so every item would look selected); sign-out → no account button → footer `AccountMenu` (initials, name, email) with «Cerrar sesión» → POST `/api/logout` with X-XSRF-TOKEN → login screen; logo/toggle → no img → emblem + name in `SidebarHeader`, `SidebarTrigger` «Mostrar u ocultar menú». Regression pin (passed first run, guard only moved): `/agenda` without session → `/login`. Added shadcn sidebar, dropdown-menu, avatar (+ sheet, tooltip, skeleton, `use-mobile`); jsdom `matchMedia` stub in test setup. Not covered: visual check in a browser; mobile sheet behavior; logout failure shows nothing (no message specified); oxlint warning `set-state-in-effect` in generated `use-mobile.ts` left as generated.
