# Sales and cash register

Objective: fill «Ventas y caja» as in the design (version 1798560507-9de5): charge services and products, and close the day's cash.
Branch: one branch per PR, straight to `main`; Codex review after every push. Runners: Pest (backend), Vitest (frontend).

## Specs

- **S1 Price of what is sold.** Articles of type «Venta» have a price in pesos; the design offers for sale only the articles with a price. Assumption: without a price an article is kept in stock but not offered.
- **S2 New sale.** «Nueva venta»: «Paciente», «Agregar servicio o producto» («Elige del catálogo», «{name}, {price}»), lines with «Quitar una unidad de X», «Agregar una unidad de X», «Eliminar X»; «Descuento» («Sin descuento», «5 %», «10 %», «15 %»), «Forma de pago» («Tarjeta», «Efectivo», «Transferencia»), «Subtotal», «Descuento», «Total», «Cobrar {total}». Empty: «Agrega un servicio o producto para cobrar.» Notice: «Venta cobrada: {total}». Offers active services, and articles with a price and stock, up to what there is.
  - States of the design: «Elige un paciente.»; not enough stock: «Ya no alcanza la existencia», «No se cobró nada. Corrige: X.», each line «Solo quedan N {unit}» or «Ya no hay»; charging: everything locked, «Registrando la venta».
  - A sold product leaves the stock (design). Assumptions: it leaves the lot that expires first, never an expired one; each line keeps the name and price it was sold at; a retry after losing the answer never charges twice.
- **S3 Sales of the day.** Empty: «Todavía no hay ventas hoy. La primera que cobres aparecerá aquí.» «Ventas de hoy»: «Folio» («V-1042») with its time, «Paciente» with what was sold, «Pago», «Total»; footer «Total del día». Tab «Nueva venta», or «Ventas» for who cannot charge.
- **S4 Register.** «Caja abierta a las 8:55 por Claudia Mena, fondo de $2,000». Closed: «Caja cerrada», «La caja está cerrada», «Para cobrar, primero ábrela con el efectivo que tengas de fondo.» or, for who cannot, «No se puede cobrar hasta que alguien con permiso la abra.»; the sales of the day stay in view. «Abrir caja»: «Fondo inicial (pesos)», from 0 («Escribe el fondo inicial. Puede ser 0.»), notice «Caja abierta con {amount}». One at a time.
- **S5 «Corte de caja».** «Resumen por forma de pago», «Total cobrado»; «Conteo de efectivo» («Fondo de X más Y en ventas.»), «Efectivo esperado», «Efectivo contado», «La caja cuadra» / «Sobrante» / «Faltante», «Cerrar caja», notice «Corte de caja registrado».
- **S6 Permissions.** See: `sales.view`; charge, open and close: `sales.create`, as in the design.
- **S7 Cancel a sale (user, L2).** Only with `sales.delete`, with a reason, and while the register it was charged in is still open. It stays in the list as «Cancelada», stops counting in the totals and in the «Corte de caja», and its products go back to the lots they came from. «Cancelar venta»: «{folio}, {patient}, {total}», «Motivo» («Escribe el motivo.»), «Los productos vuelven al inventario: X (N).» only when it had products, «Volver», «Cancelar venta», notice «Venta V-1046 cancelada»; in the list «Canceló X a las HH:MM. Motivo: …».

## Tasks

| ID | Specs | Route | Status | Evidence |
|----|-------|-------|--------|----------|
| T1 | S1 | inline | done (0.43.0) | price of retail articles, API and dialog |
| T2 | S4, S6 | inline · Risk item 4 | done (0.44.0) | backend: open the register and see it |
| T3 | S2, S3, S6 | inline · Risk item 4 | done (0.45.0) | backend: charge a sale, sales of a day |
| T4 | S5, S7 | inline · Risk items 1 and 4 | done (0.46.0) | backend: cancel a sale, close the register (needs the sales, so it goes after T3) |
| T5a | S2, S4, S7 | inline | done (0.47.0) | frontend: open the register, sales of the day, cancel |
| T5b | S3 | inline | done (0.48.0) | frontend: «Nueva venta» |
| T6 | S5 | inline | pending | frontend: «Corte de caja» |

## Log

- **L1 (2026-12-28, user):** reports in the design come almost entirely from income, and no charge is registered yet. How to go on? Chosen: "Ventas primero". This replaces the earlier order that left sales as number 4.
- **L2 (2026-12-29, user):** on cancelling with the «Eliminar» permission, a reason, an open register, «Cancelada» in the list, out of the cut and products back in stock: "si correcto eso esta bien y asi es el deber ser". The user also asks for a message so that Claude Design adds what the design lacks.
- **L3 (2026-12-29, user):** "perfecto el diseño ya se actualizo": version 1798560507-9de5 brings the closed register, opening it, cancelling a sale and the states that were missing; it matches the assumptions. Kept different on purpose: when the stock changed meanwhile the inventory dialog does not say «Alguien más movió este artículo», since it may be this person's own movement whose answer was lost.
- **L4 (2026-12-29):** T2 and T3 done, RED seen. Sales go one at a time, each holding the open register, so the same sale sent twice at once is found and none gets into a register being closed. SQLite cannot show two at once: an independent check on PostgreSQL covers it. Selling raises the `revision` of the article.
- **L4b (2026-12-29):** Independent verifier on PostgreSQL 17 with 8 processes: the same sale 80 times is one, no overselling, no deadlocks, one register open, 756 money combinations right. Fixed after it, tests first: a quantity `true` was charged as 0, a date of the year 0 answered 500, the same key with another discount and equal total was taken as the same sale. Known: who has `sales.view` sees the patient's name in every sale, as in the design, also a specialist if she is given it.
- **L4c (2026-12-29):** The user approved the native review of T3: approved, no blockers. Taken from it before the tables exist: indexes for the lines of a sale, its movements and the sales of a register.
- **L5 (2026-12-29):** T4 done, RED seen. The cut is refused when the expected cash is no longer the one on screen. Cancelling and closing hold the register like charging does. Sending either again after losing the answer changes nothing.
- **L5b (2026-12-29):** Independent verifier on PostgreSQL 17 with 8 processes: no defects in cancelling or closing. 252 registers closed under load with the exact expected cash, 80 sales cancelled 8 times at once return their products once. Known: rolling the migration back loses who cancelled and the counts.
- **L5c (2026-12-29):** The user approved the native review of T4: approved, no blockers. Known: rolling the migration back and forth after a cancellation would count that sale again, so fix forward. Not taken from Codex: returned products follow the expiry their lot has now, because a lot number has one expiry and changing it on an empty lot is a correction.
