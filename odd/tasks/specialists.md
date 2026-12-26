# Feature: specialists

Objective: specialists get an account, a specialist profile and their own clients; a specialist sees only the clients in her charge. First of three features (specialists 0.4.0 → services 0.5.0 → agenda 0.6.0).
Branch: `feat/specialists` from `main`. Delivery: one PR to `main`, one Codex round (security or data loss fixed before merge, the rest to issues). Runners: `vendor/bin/pest`, `npx vitest run`.

## Specs

- **S1 Specialists have an account.** "creo que los especialistas deben tener cuenta por que al final del día igual ellos deberían de poder checar sus propias agendas". A new role «Especialista» exists next to Administración and Asistente; its permissions are set on the Roles screen like the others.
- **S2 More than one specialist.** "ahorita es una sola especialista pero me gusatría que dejaramos preparado para poder tener mas especialistas". A specialist profile belongs to a user: the areas she attends (one or more of facial, inyectable, corporal) and her room (cabina). Being a specialist does not depend on the role (an Administración user may also be a specialist). *Assumption:* Administración sets the profile from the Usuarios screen; the design has no screen for it.
- **S3 A specialist sees only her clients.** "solamente en este caso va a ver las agendas y los clientes asociados a ellos como la histaría clinica de cada uno de ellos". For a user with role «Especialista», the clients list, the client file, the clinical history and the evolution notes cover only the clients in her charge (S4); any other client answers 404, enforced in the backend.
- **S4 The specialist in charge, and moving a client.** "al momento de moverla de especialista todo su historial se mueva al nuevo se actualice y quede de nuevo y si necesita regresar entonces se vuelve a mover". Agreed refinement: "va" to (a) only access moves, the history is not rewritten: past appointments and notes keep who attended and who wrote; (b) a specialist with an active appointment with a client also sees her (delivered with the agenda feature, 0.6.0). Each client has at most one specialist in charge. Every move is recorded: who, when, from and to.
- **S5 Who moves clients.** "quien es la que agenda y asi es la asistente, secretaria que es la que ve toda la agenda general y la que puede mover a la clienta con los especialistas". Moving a client needs `clients.update` (Asistente gets it from the Roles screen); it is done from the client file with «Cambiar especialista». Asistente and Administración see every client.
- **S6 Release.** Version 0.4.0 in `backend/config/api.php` and `frontend/package.json`, CHANGELOG entries, README changes proposed before writing them (changelog-versioning skill).

Out of scope here: services catalog (0.5.0, "administrable porfvaor"), agenda and the first-appointment assignment (0.6.0).

## Tasks

| ID | Specs | Route | Status | Evidence |
|----|-------|-------|--------|----------|
| T1 | S1, S2 | inline | done (2c353b8, b950ef1) | backend: role «Especialista» (new migration, the role starts without permissions), specialist profile set with `PATCH /api/users/{user}` `specialist: {areas, room} \| null`, shown in the users list. Listing specialists moves to T2, where the move dialog needs it |
| T2 | S4, S5 | inline | pending | backend: specialist in charge on the client, move it, record every move |
| T3 | S3 | inline | pending | backend: specialists see only their clients (list, file, history, notes) — Risk item 2, independent verifier |
| T4 | S2 | inline | pending | frontend: specialist profile on Usuarios |
| T5 | S4, S5 | inline | pending | frontend: specialist in charge and «Cambiar especialista» on the file |
| T6 | S6 | inline | pending | version 0.4.0, changelogs, README proposal |

## Log

- **L1 (2026-12-24, user):** "si porfvaor vamos con la agenda" → the agenda needs services and specialists, which do not exist yet. Decisions in this conversation, quoted in the specs: one specialist today, ready for more; specialists have an account; a specialist sees only her clients and their histories; a client is first associated by an appointment, then the user proposed moving the client between specialists, and accepted the two refinements; the assistant schedules, sees the whole agenda and moves clients; the services catalog is "administrable".
- **L2 (2026-12-24):** T1 done. RED seen for the role (missing from `/api/roles`, 422 on PATCH) and for the profile; the frontend role list and test fixtures learned «Especialista» (RED: the users list did not render). TDD gap, declared: the profile removal and its validation were written together with the first profile test; added their tests after and checked them by removing the code (the removal test failed; `min:1` turned out redundant with `required_with` and was dropped). Area values: `facial`, `injectable`, `body`. Pest 370/370, Larastan 0, Vitest 132/132.
- **L3 (2026-12-24, user):** "comunicate con claude designe para comentarle eso y que se pueda generar la pantalla y asi yo verla en el diseño porfvaor" — no tool here can ask Claude Design for screens (DesignSync only syncs design-system components); a brief was handed to the user to paste there. Frontend tasks T4 and T5 wait for those screens.
- **L4 (2026-12-26, user):** on the design's rule that a specialist attending a client not in her charge sees only the appointment and the allergy: "si debe ver el expediente por que si hay algo el medico que la esta tratando debe saberlo" — S4(b) stands: during an active appointment she sees the whole file. A correction message for Claude Design was handed to the user. Design rules adopted (from the new screens): appointments already booked do not move with the client; removing a specialist profile with pending appointments is refused and asks who keeps her clients — both need appointments, so they come with the agenda (0.6.0). Slowness check: `GET /api/clients` takes ~2.2 s locally, 8 queries at ~226 ms each to the cloud database, 4 of them session and cache rows (both drivers are `database`).
- **L5 (2026-12-26):** Claude Design fixed PantallaAgendaEspecialista: a specialist attending a client not in her charge gets «Abrir expediente» in the appointment detail and sees the clinical history, notes and allergies on the day of the appointment, until it is marked Terminada or No asistió. The file shows «Ves este expediente por tu cita de las H» and «No está a tu cargo. Cuando la cita termine, dejarás de verlo.» This defines S4(b) "active appointment" for the agenda (0.6.0).
- **L6 (2026-12-26, user):** "estoy viendo la pantalla de clientes vamos a cambiarla porpacientes para que sea más adecuado". Done: every Spanish UI string, the menu, the Roles module label, the three backend messages and the URLs (`/clientes` → `/pacientes`) now say paciente/pacientes. API resources and code identifiers keep `clients`. RED seen: 76 frontend and 3 backend tests failed after renaming their expectations.
