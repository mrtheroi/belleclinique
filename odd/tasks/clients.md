# Clients (Clientes)

Objective: register clients with the personal data of the clinical history form and open each client's file. Branch `feat/clients` (from `feat/foundation`). Delivery: ask-on-risk. Runners: Pest (backend), Vitest (frontend).

## Specs

- **S1 — Personal data.** "para el modulo de clientes necesito que porfavor que nos guiemos de la historia clinica ya que ahi es donde vamos a sacar los datos del formulario para los nuevos clientes" · "la primera parte del pdf es datos personales, para agregar a un nuevo cliente ocupamos esos datos". Fields of «DATOS PERSONALES» (PDF `HISTORIAL CLINICO CORREGIDO 2.pdf`, page 1): Nombre completo, Edad, Estado civil (Solter@ / Casad@), Profesión, Lengua, Religión, Domicilio, Alergias, Teléfono, Correo, Fecha. Edad is stored as birth date: "guarda la fecha de naciemiento porfvaor"; the age is computed. Fecha = registration date, set by the system. "no, debe ser como esta en el formulario que te envio" → every field is asked in the new-client form. *Assumption:* every field is required (Alergias accepts «Ninguna»); nombre needs two words and teléfono 10 digits, as in the design.
- **S2 — Clients API.** JSON:API like the rest of the API: list (paginated, search by name or phone), create, show. Guarded by the catalog permissions `clients.view` / `clients.create` (Administración always).
- **S3 — Clients screen.** From the design (PantallaClientes): «Clientes», search «Buscar por nombre o teléfono», empty result «Nadie coincide con “{q}”. Revisa el nombre o prueba con el teléfono.», button «Nueva clienta» opens the form with every S1 field, «Cancelar» / «Guardar clienta». Tapping the name opens the client's file.
- **S4 — Client file.** Shows the personal data with the computed age, and "de ahi pues debemos poner un boton de llenar la historia clinica": a button «Llenar historia clínica». The clinical history itself (rest of the PDF) is a later feature; the button leads to its route.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1, S2 | inline · Risk item 1 (new table migration), item 2 (permission guard) | done (pest 216/216, larastan 0) | see L4 |
| T2 | S2 | inline | done (pest 228/228, larastan 0) | see L5 |
| T3 | S3 | inline | done (vitest 53/53, tsc 0, oxlint 0) | see L6 |
| T4 | S4 | inline | pending — client file + «Llenar historia clínica» | — |
| T5 | all | independent verifier (Risk item 2: personal health data access) | pending | — |

## Log

- **L1 (2026-12-23, user):** "para el modulo de clientes necesito que porfavor que nos guiemos de la historia clinica ya que ahi es donde vamos a sacar los datos del formulario para los nuevos clientes /Users/cesarvalero/Downloads/HISTORIAL\ CLINICO\ CORREGIDO\ 2.pdf la primera parte del pdf es datos personales, para agregar a un nuevo cliente ocupamos esos datos por fvaor dime si lo vez?"
- **L2 (user):** "guarda la fecha de naciemiento porfvaor"
- **L3 (user):** "no, debe ser como esta en el formulario que te envio y de ahi pues debemos poner un boton de llenar la historia clinica" — answer to the proposal "only name and phone required" (design: «Con nombre y teléfono basta para agendar. El resto se completa en su primera visita.»): rejected; the form asks every personal field.
- **L4 (2026-12-23):** T1 TDD: `clients` table (new; no existing data touched), `Client` model with `age()`, `MaritalStatus` enum (`single`/`married`), `POST /api/clients` behind `can:clients.create` returning a `clients` document (`name`, `birth_date`, `marital_status`, `occupation`, `language`, `religion`, `address`, `allergies`, `phone`, `email`, `age`, `registered_on`). One message per field: «Escribe nombre y apellido.», «Escribe una fecha de nacimiento válida.» (also future dates), «Elige soltera o casada.», «Escribe su profesión.», «Escribe su lengua.», «Escribe su religión.», «Escribe su domicilio.», «Escribe sus alergias o «Ninguna».», «El teléfono debe tener 10 dígitos.», «Escribe un correo válido.». Input is squished, the phone keeps only digits, the email is lowercased. Two tests (validation, tidying) were written together before GREEN. The user must run `php artisan migrate` on the cloud DB to create the table.
- **L5 (2026-12-23):** T2 TDD: `GET /api/clients` (`can:clients.view`) ordered by name, paged like users (`PagedRequest` extracted from `ListUsersRequest`), `filter[search]` matches any part of the name ignoring accents and capitals (stored `search_name` = lowercase ASCII, so SQLite and Postgres behave the same) or the start of the phone digits; `GET /api/clients/{client}` (`clients.show`, `can:clients.view`, 404 when missing). Not covered: `%`/`_` typed in the search act as LIKE wildcards.
- **L6 (2026-12-23):** T3 TDD: `/clientes` lists clients (columns Clienta with email, Teléfono «55 1234 5678», Edad «N años»; the design's «Cita de hoy», «Última visita», «Visitas» wait for Agenda), header «N clientas registradas» / «1 clienta registrada» counting everyone even while searching, debounced (300 ms) search «Buscar por nombre o teléfono» sending `filter[search]`, empty result «Nadie coincide con “{q}”. Revisa el nombre o prueba con el teléfono.», pager «Página X de Y» (shared `ListPager`, moved from users). «Nueva clienta» (only with `clients.create`, via `can()`) opens a form with every personal field in the paper order (Estado civil as Soltera/Casada radios), «Guardar clienta» → notice «{nombre} se agregó a clientes»; field errors from the 422 document; general failure «No pudimos guardar a la clienta. Inténtalo de nuevo.» (its test passed on first run: the code already existed). Tapping the name → T4.
