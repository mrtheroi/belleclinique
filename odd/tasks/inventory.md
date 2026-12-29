# Inventory: articles, lots and movements

Objective: fill «Inventario» as in the design (version 1798475903-4800), with several lots per article.
Branch: one branch per PR, straight to `main`. Delivery: API, then screen; Codex review after every push. Runners: Pest (backend), Vitest (frontend).

## Specs

- **S1 List.** «Inventario», «N artículos, N por resurtir», search «Buscar artículo o lote», tabs «Todos», «Por resurtir (N)», «Por caducar (N)». Columns «Artículo», «Tipo», «Lote», «Caducidad», «Existencia», «Mínimo», «Estado». Empty cells: «Sin lote», «No aplica». Empty filter: «No hay artículos con ese filtro.»
- **S2 States.** In this order: «Agotado» (none left), «Bajo mínimo» (less than the minimum), «Por caducar» (45 days or less), «Disponible».
- **S3 Several lots per article (user, L2).** "Un solo artículo «Toxina botulínica 100 U» con 8 viales y sus dos lotes, cada uno con su caducidad y existencia. El mínimo se compara con el total y se avisa del lote que caduca primero. Al registrar una salida se elige el lote."
- **S4 Movements.** «Registrar movimiento»: «Entrada» («Compra», «Ajuste de conteo») or «Salida» («Uso en cabina», «Merma», «Caducado»), «Cantidad», «Motivo». Errors: «Escribe una cantidad entera mayor que cero.», «Solo hay N viales.»
  - Assumptions: an entry says its lot and expiry, both optional, but an expiry needs a lot. The same lot is added to, and keeps one expiry. A purchase cannot be already expired. Who registered each movement and when is kept; no screen shows it yet (not in the design).
  - A movement says the `revision` of the article on screen, which goes up with each movement: if it changed meanwhile it is refused, so two people at once, or a retry after losing the answer, never count twice.
- **S5 Articles (assumption: the design does not show how).** Name (not repeated), type («Inyectable», «Cabina», «Venta»), unit and minimum; added and corrected, never deleted. The price of what is sold comes with the sales module.
- **S6 Permissions.** See: `inventory.view`; add an article: `inventory.create`; correct one or register movements: `inventory.update`, as in the design.
- Out of scope: discounting by itself what a session or a sale uses.

## Tasks

| ID | Specs | Route | Status | Evidence |
|----|-------|-------|--------|----------|
| T1 | S2–S6 | inline · Risk item 4 (movements at the same time) | done (0.41.0) | backend: articles, lots, movements |
| T2 | S1–S6 | inline | done (0.42.0) | frontend: «Inventario» |

## Log

- **L1 (2026-12-28, user):** "listo el merge", to: when #54 is merged, inventory starts.
- **L2 (2026-12-28, user):** what happens when a new lot arrives while some of the previous one is left? Chosen: "Varios lotes por artículo".
- **L3 (2026-12-28):** T1 done (0.41.0), RED seen. Independent verifier on PostgreSQL 17 with up to 12 processes: no negatives, no duplicate lots, the quantity always matches the movements. Fixed, tests first: a retry counted twice when the stock was back to the same number (Codex on #55 too), so a movement now carries `revision`; a purchase into an already expired lot; 500 when a name is taken at the same time or `direction` is a list; «½ ml» and «¼ ml» taken as one name; one lot written with two encodings. Left as known: an id beyond bigint answers 500, as in the rest of the API.
- **L4 (2026-12-28):** The user approved the native review of the API: approved, no blockers; the verifier's recheck and Codex are clean. Fixed after it, tests first: a mistyped expiry can be written again once the lot is empty («Merma», then «Ajuste de conteo»); names with invisible characters; the messages of a unit too long and a minimum too high.
- **L5 (2026-12-28):** T2 done, RED seen. An article with several lots shows each one with what is left; one already expired says «Caducó el …». After losing an answer the dialog keeps the old `revision`, so trying again cannot count twice.
