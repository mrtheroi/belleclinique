# JSON:API contract
Objective: every API response, request body and error follows the JSON:API spec. Branch: feat/foundation. Delivery: work-unit commits (push/PR is the user's call). Runners: Pest (backend), Vitest (frontend).

## Specs

- **S1 — Resource documents.** "para el resource y los contratos con el front end tiene que se por medio json api spec" / "migra todo a JSON:API incluidos los errores porfavor".
  - Responses use `{ data: { type, id (string), attributes, relationships, links } }` with `Content-Type: application/vnd.api+json` (Laravel 13 `JsonApiResource`).
  - Types: `users`, `roles`, `permission-modules`.
  - Assumption: `/me` and login return the current `users` resource (attributes `name`, `email`, `permissions`).
- **S2 — Relationships.** "el relationship esta bien": a user's role is the `roles` relationship (`{ data: [{ type: 'roles', id }] }`, one item: Spatie's relation is to-many and `?include=` loads real relations); clients ask for it with `?include=roles` and get it in `included`.
- **S3 — Pagination meta.** "tambien agrega el meta para la paginacion porfvaor": the users list is paginated with `page[number]` and `page[size]`; `meta.page` has `current_page`, `per_page`, `from`, `to`, `total`, `last_page` (snake_case like the attributes); top-level `links` has `first`, `last`, `prev`, `next`.
  - Assumption: default page size 25, max 100; `meta.active` counts users with access (the header «N activos de M»).
- **S4 — Self links.** "al igual que el link self si eres tan amable": every document has top-level `links.self` (the requested URL); `users` and `roles` objects have `links.self` to their own endpoint.
  - Assumption: `GET /api/users/{user}` and `GET /api/roles/{role}` are added (admin only) so those self links resolve. Catalog entries have no self link (no endpoint per module).
- **S5 — Errors.** Every error response is `{ errors: [{ status, title, detail, source? }] }` with `application/vnd.api+json`: 401, 403, 404, 405, 422, 429, 500.
  - Validation errors: one object per message, `source.pointer` `/data/attributes/{field}` for body fields and `source.parameter` for route/query parameters.
  - Messages stay the same Spanish texts as today.
- **S6 — Request documents.** Assumption from "migra todo": POST/PATCH bodies are `{ data: { type, attributes } }` (PATCH also `id`), sent with `Content-Type: application/vnd.api+json`.
  - Login uses type `sessions`; accepting an invitation uses type `invitations`.
- **S7 — Frontend.** The frontend sends and parses JSON:API documents (Zod), reads errors by `source.pointer`, asks for `?include=roles`, and shows a pager below the users table when there is more than one page. Every current screen keeps its behavior and messages.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S5 | inline | done (pest 133/133, larastan 0) | see L4 |
| T2 | S6 | inline | done (pest 139/139) | see L5 |
| T3 | S1, S2, S4 | inline | done (pest 141/141, larastan 0) | see L6 |
| T4 | S3 | inline | done (pest 146/146, larastan 0) | see L7 |
| T5 | S7 | inline | done (vitest 33/33, tsc 0, oxlint 0; pest 147/147) | see L8 |
| T6 | all + foundation T6 | independent verifier (Risk item 2: auth/permissions contract) | done — no blockers; 2 findings fixed | see L9 |

## Log

- **L1 (2026-12-23, user):** "tengo una pregunta que no te hice y que creo que es mi culpa por si tienes que hacer muchos cambios y es que para el resource y los contratos con el front end tiene que se por medio json api spec, porfvaor me comentas si estamos usando eso en el contrato porfvaor o hay que hacer cambios en ello"
- **L2 (2026-12-23, user):** "migra todo a JSON:API incluidos los errores porfavor pero recuerda que \n\nel relationship esta bien, tambien agrega el meta para la paginacion porfvaor, al igual que el link self si eres tan amable" (the sentence after "recuerda que" looks cut; asked the user).
- **L3:** Laravel 13.49 ships `Illuminate\Http\Resources\JsonApi\JsonApiResource` (relationships only with `?include=`, sets the media type); it does not format errors. The foundation T6 verifier was paused until this migration lands.
- **L4:** T1 TDD: `App\Http\JsonApi\ErrorDocument` rendered for `api/*` in `bootstrap/app.php`: 401, 403 (AuthorizationException and Spatie/HTTP 403), 404 (missing model or route), 405, 429 with `Retry-After` (login lockout now throws `ThrottleRequestsException`), 500 always «Server Error» (no internal message), 422 one object per message with `source.pointer` or `source.parameter` (route parameter names). Tests use a new `assertJsonApiValidationErrors` macro (tests/Pest.php). Frontend still parses the old error format until T5.
- **L5:** T2 TDD: `App\Http\JsonApi\DocumentRequest` (abstract form request) checks `data.type` («El documento debe ser de tipo «users».», pointer `/data/type`) and on PATCH `data.id` («El id del documento debe ser «{id}».», pointer `/data/id`), then validates `data.attributes` with the existing rules and messages. Used by Login (`sessions`), Invite and Update (`users`), Accept invitation (`invitations`). Existing tests converted with the `document()` helper (tests/Pest.php).
- **L6:** T3 TDD: base `App\Http\JsonApi\Resource` (+ `ResourceCollection`) adds top-level `links.self` (request URL); `users` (list item and current user; current user has `permissions`), `roles` (`name`, `editable`, `permissions`) and `permission-modules` (id = module key) resources; `roles` relationship via `?include=roles`; resource `links.self` to new admin-only `GET /api/users/{user}` (`users.show`) and `GET /api/roles/{role}` (`roles.show`). Note: keys come as `id` then `type` (framework order). Top-level self of a POST is the POST URL.
- **L7:** T4 TDD: `GET /api/users` paginated (`page[number]`, `page[size]`, default 25, 1–100 else 422 «El tamaño de página debe estar entre 1 y 100.» with `source.parameter` `page[size]`); `meta.page` (`current_page`, `per_page`, `from`, `to`, `total`, `last_page`) and `meta.active` (everyone but suspended accounts with a password); `links` `first`/`last`/`prev`/`next` keep `page[size]`, plus `self`. Query-string validation errors now use `source.parameter` (`ErrorDocument`).
- **L8:** T5 TDD (mocks moved to JSON:API first → RED, then GREEN): `src/lib/json-api.ts` (media type, `resourceSchema`, `relatedIdentifiers`, `requestDocument`); `apiRequest` sends `Accept`/`Content-Type: application/vnd.api+json`; auth reads the `users` document (id is now a string, adds `permissions`), login/accept send `sessions`/`invitations` documents; `validationErrors` reads `errors[].source.pointer|parameter`; users screen reads `?include=roles&page[number]&page[size]=25`, the role from `included`, the header from `meta.active` / `meta.page.total`, PATCH/POST send documents with `?include=roles`; new `UsersPager` («Página X de Y», «Anterior», «Siguiente») only when `last_page > 1`. Fixtures in `src/test/json-api.ts`. Backend pin: body sent as `application/vnd.api+json` is read. Not covered: browser check; the table empties briefly while a new page loads.
- **L9 (2026-12-23):** Independent verifier over b6e60e0..a56691b: all specs PASS (S7 PARTIAL only for the spec text `include=role`, now `roles`); no blockers. Fixed from its findings (TDD, RED seen): 404 detail no longer shows the model class (Laravel wraps `ModelNotFoundException` in `NotFoundHttpException` before render, matched through `getPrevious()`); `DocumentRequest` keeps only JSON:API query parameters (`include`, `fields`, `sort`, `page`, `filter`), so a query string can no longer fill attributes. Probes kept as regression tests: `backend/tests/Feature/JsonApi/VerifierRegressionTest.php`, `frontend/src/lib/json-api-contract.test.ts` + `src/test/captured-documents.json`. Not fixed (not requested): pagination links drop `include=roles`; `abort(500, 'msg')` shows its message; no `Location` on 201; unknown `include` ignored; a new invitee is appended to the visible page until refetch. Pest 196/196, Vitest 43/43, Larastan 0.
