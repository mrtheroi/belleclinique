# Agenda

Objective: book appointments per specialist and follow them through the day, as in the design, plus cancel and reschedule.
Branch: one `feat/agenda-*` branch per PR, straight to `main`. Delivery: small PRs (~400 lines), Codex review after every push. Runners: Pest (backend), Vitest (frontend).

## Specs

- **S1 Who an appointment goes with.** "en la agenda para agendar el paciente debe tener ya un especialista, es como si fuera a solicitar una cita con el dr otorrino Dr. Perez si la secretaria ya sabe que mi dr es el dr PErez entonces no hay nada que hacer pero si hay varios especialistas otorrinos y es mi primera vez bueno tengo que elegir a uno y al momento de crear la cita entonces ahi me asignan al especialidata". "puede agendarla con otra especialista sin cambiar a quien está a cargo". An appointment always has a specialist who attends the service's area. A patient «Sin asignar» becomes the patient of the specialist of her first appointment (logged as a specialist change). Booking with another specialist leaves who is in charge unchanged; the design says «{aCargo} es su especialista a cargo. {esp} podrá ver su expediente el día de la cita, hasta que termine.»
- **S2 Booking, as in the design.** «Nueva cita» («La duración y el precio salen del servicio.»): «Cliente», «Servicio» (active services, «N, X min»), «Fecha» (not in the past), «Hora» (15-minute grid, 09:00 to 17:45, 15:00 by default), «Especialista» when more than one attends the area (the one in charge first when she attends it; «Libre» / «Ocupada hasta HH:MM»). The appointment copies the service's duration and price. Errors: «Elige un cliente.», «Elige un servicio.», «Elige una fecha.», «Elige quién la atiende.», «${esp} ya atiende a ${cli} a las ${h}. Elige otra hora u otra especialista.» (without « u otra especialista» when only one attends the area), «La cita terminaría después del cierre, a las 18:00.» Notice «Cita agendada para ${cli} a las ${h} con ${esp}». New appointments start «Por confirmar». The clinic opens 9:00 to 18:00 and is closed on Sundays (assumption: an error message for a Sunday, see the design message).
- **S3 Day view, as in the design.** One column per specialist (name, «${areas}, ${cabina}»), 9:00 to 18:00, title like «Martes, 22 de diciembre», subtitle «N citas, M por confirmar» («Tu agenda: » for a specialist), area filter «Área» / «Todas las áreas» when there is more than one column, «Día anterior» / «Día siguiente» skipping Sundays, «Hoy», a now line, cards coloured by area. A specialist sees only her own column and appointments. Empty states as in the design.
- **S4 States, as in the design.** «Por confirmar» → «Confirmada» («Confirmar cita») → «En espera» («Registrar llegada») → «En curso» («Iniciar atención») → «Terminada» («Terminar cita»); «Marcar que no asistió» → «No asistió» from Por confirmar or Confirmada. Notice «${cli}: ${estado}». Needs `appointments.update`. «Atiende» changes the specialist (not for a specialist; Por confirmar, Confirmada, En espera): «Ahora la atiende ${n}» or «${n} ya atiende a ${cli} a las ${h}».
- **S5 Cancel and reschedule (not in the design).** "si añadelos y dame el texto para que el diseño este acorde porfvaor". Assumptions until the design answers: «Cancelar cita» from Por confirmar, Confirmada or En espera, after a confirmation; a cancelled appointment frees its time and leaves the columns; nothing is deleted. «Reagendar» from Por confirmar or Confirmada: new date, time and specialist with the booking rules; it goes back to «Por confirmar» and keeps its service, duration and price. Both need `appointments.update`, and neither is offered to a specialist. Copy: see the message sent to Claude Design (L3).
- **S6 Temporary file access.** A specialist sees the whole file of a patient not in her charge while that patient has an active appointment with her today (until Terminada or No asistió).
- **S7 Today's appointment.** «Cita de hoy» on the patient list and the patient file, as in the design.
- **S8 Release.** Version, changelogs and approved README changes per PR.

## Tasks

| ID | Specs | Route | Status | Evidence |
|----|-------|-------|--------|----------|
| T1 | S1, S2 | inline | pending | backend: appointments table, `POST /api/appointments` with its rules, `GET /api/appointments?date=` per role |
| T2 | S4, S5, S6 | inline | pending | backend: state changes, reassigning, cancel, reschedule, temporary file access |
| T3 | S3 | inline | pending | frontend: day view |
| T4 | S2 | inline | pending | frontend: «Nueva cita» dialog |
| T5 | S4, S5 | inline | pending | frontend: appointment detail with state buttons, «Atiende», cancel and reschedule |
| T6 | S7 | inline | pending | frontend: «Cita de hoy» |

## Log

- **L1 (2026-12-27):** "si porfvaor vamos con la agenda" (earlier); services catalog first, done in #21–#24. Before starting: "primero si ya la rama ya esta mergeada entonces ya debe eliminarse, por otro lado en la agenda para agendar el paciente debe tener ya un especialista, es como si fuera a solicitar una cita con el dr otorrino Dr. Perez si la secretaria ya sabe que mi dr es el dr PErez entonces no hay nada que hacer pero si hay varios especialistas otorrinos y es mi primera vez bueno tengo que elegir a uno y al momento de crear la cita entonces ahi me asignan al especialidata, me doy a entender?"
- **L2 (2026-12-27):** "puede agendarla con otra especialista sin cambiar a quien está a cargo".
- **L3 (2026-12-27):** The design has no cancel or reschedule. User: "si añadelos y dame el texto para que el diseño este acorde porfvaor". Proposed copy sent to Claude Design; S5 holds it as assumptions until the design answers.
- Design map: day view per specialist, 9–18, 15-minute slots, Sundays closed; states pendiente/confirmada/espera/curso/terminada/falta; booking dialog picks the specialist among those attending the service's area.
