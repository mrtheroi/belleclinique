# Clinical history

Objective: capture the clinical history of a client as in the design (PantallaHistoria, version 1798138983-4cf1) and the paper form (PDF page 13 and pages 3–5), save it in pauses, complete it with a signature, and summarize it on the file.
Branch: feat/clinical-history (from feat/clients). Delivery: one PR per feature, stacked on the previous feature, with a «@codex review» comment (user, 2026-12-24). Tests: Pest (backend), Vitest (frontend).

## Specs

- **S1 — Sections, in order (design `Rl`).** «Heredofamiliares», «No patológicos», «Patológicos», «Luz y medicamentos», «Enfermedades de la piel», «Ginecoobstétricos», «Médico estéticos», «Motivo de consulta», «Valoración médica», «Revisión y firma». Left nav «Secciones de la historia clínica», free jumps, check «Completa» on finished steps; «Anterior» / «Siguiente» («Siguiente» stays on the step and highlights what is missing).
- **S2 — «Heredofamiliares».** "Marca qué familiares la han tenido. Si nadie, marca «Nadie»." Table «Enfermedad» × «Madre», «Padre», «Abuelos maternos», «Abuelos paternos», «Nadie»; rows «Diabetes», «Hipertensión», «Cáncer», «Cardiopatías». «Nadie» clears the others and vice versa. A relative ticked for «Cáncer» shows «Tipo de cáncer» (placeholder «Por ejemplo, de hígado»). Error «Marca una opción en cada enfermedad.».
- **S3 — Yes/no sections.** Every question must be answered; a «Sí» with detail fields needs at least one filled; missing selects/textareas «Completa este dato.».
  - «No patológicos» ("Hábitos del cliente."): «¿Fuma?» (Tabaquismo; «¿Cuántos por día?», «Años de consumo o exposición»), «¿Convive con personas que fuman?» (Fumador pasivo), «¿Consume alcohol?» (Alcoholismo).
  - «Patológicos» ("Pregunta una por una. Si contesta que sí, anota el detalle."): «¿Ha tenido hospitalizaciones?» («¿Cuántas veces?», «Diagnóstico», «Fecha» month); «¿Tiene enfermedades crónicas?» («Cuáles», flagged); «¿Toma algún medicamento?» («Nombre del producto», «Tiempo que lleva tomándolo»); «¿Tiene alguna enfermedad autoinmune?» («Cuál», flagged); «¿Obesidad?»; «¿Tiene alguna patología vascular?» («Cuál», flagged); «¿Ha tenido cirugías?», «¿Ha recibido transfusiones?», «¿Ha tenido fracturas?» («Especifique»).
  - «Luz y medicamentos» ("¿Ha recibido o toma alguno de estos? Pueden hacer la piel más sensible a la luz."): «Fototerapia»*, «Luces LED», «Sulfonamida»*, «Tetraciclina»*, «Fenotiazina»*, optional «Especifique» (placeholder «Dosis, fecha o tratamiento»).
  - «Enfermedades de la piel» ("¿Tiene o ha tenido alguna?"): «Acné», «Psoriasis»*, «Dermatitis»*, «Herpes»*, «Alergias en la piel»*, «Impétigo»*, «Cáncer de piel»* (* = flagged).
  - «Médico estéticos» ("Tratamientos estéticos que ya se haya hecho, aquí o en otro lugar."): «¿Se ha aplicado toxina botulínica?», «¿Se ha aplicado rellenos?» (plus «Facial o corporal»: «Facial»/«Corporal»/«Ambos»), «¿Se ha hecho peeling?» — each with «Producto y marca», «Fecha» (month), «Zona tratada»; «¿Se ha hecho láser?» with «Producto y marca», «Fecha», «Zona y tipo».
- **S4 — «Ginecoobstétricos»** ("Son preguntas íntimas: hazlas en privado. El cliente puede no contestarlas."): required select «¿Se contesta esta sección?» «Sí» / «No aplica» / «Prefiere no contestar»; with «Sí», all optional: «Menarca (edad)», «Última menstruación» (not future), «Ritmo» («28 x 4»), «Ciclos regulares», «Polimenorrea», «Hipermenorrea», «Dismenorrea» (Sí/No), «IVSA (edad)», «Parejas sexuales», «Gestas (G)», «Partos (P)», «Abortos (A)», «Cesáreas (C)», «Última citología», «Resultado», «Método de planificación actual». Not shown nor required for «Hombre»; shown and required for «Mujer» or unknown sex.
- **S5 — «Motivo de consulta»** ("Con las palabras del cliente."): required textarea «¿Qué le gustaría atender o mejorar?».
- **S6 — «Valoración médica»** ("La llena la médica. Puedes guardar la historia sin esta sección."): «Peso (kg)», «Talla (m)», «TA» («120/80»), «FC», «Temp. (°C)», «Exploración física», «Diagnóstico», «Plan de tratamiento»; nothing required; done when «Diagnóstico» and «Plan de tratamiento» are filled. No medical role exists: whoever can capture the history can fill it (as in the design).
- **S7 — «Revisión y firma»** ("Lean el resumen con calma antes de firmar."): «Avisa a la especialista antes de atender» listing the flagged «Sí» answers with detail; «Faltan datos» linking each incomplete section; the summary; signature pad «Firma del cliente» («Borrar», aria «Área de firma»); checkbox «El cliente leyó el resumen y confirma que la información es correcta.». «Guardar historia clínica» disabled until nothing is missing, signed and checked → «Historia clínica guardada», back to the file, recorded as captured by the signed-in user.
- **S8 — Pause.** Header «Historia clínica», subtitle name, sex, phone; «Datos personales» and «Guardar y salir»; back «Expediente»; red «Alergia: x» line. «Guardar y salir» → «Avance guardado», back to the file.
- **S9 — File card and summary.** Card «Historia clínica»: «Capturada por {nombre}» / «Captura en pausa» / «Todavía no se captura»; button «Actualizar» (outline) / «Continuar» / «Capturar»; empty body «Captúrala antes de su primera atención. Son las secciones del formato en papel y puedes guardar y seguir después.». Summary: «Motivo de consulta», «Heredofamiliares», «Contestó que sí», «Luz y medicamentos, detalle», «Contestó que no», «Ginecoobstétricos», «Signos y medidas» / «Exploración física» / «Diagnóstico» / «Plan de tratamiento» or «Valoración médica»: «Pendiente de la médica»; empty values «Sin registrar» / «Nada» / «Nada todavía». Banner flags: «Avisa a la especialista antes de atender» (« También: {flags}.» after an allergy). Dialog button «Capturar»/«Continuar historia clínica».
- **S10 — Permissions.** See the history: `records.view`. Capture or continue: `records.create`; update a completed one: `records.update`. Without `records.view` the card says «Tu rol no incluye el expediente clínico. Pide acceso a administración si lo necesitas.».
- **Assumptions:** the signature is stored with the completed history as a PNG image; the consents (PDF pages 6–8) and follow-up sheets (pages 9–12) are not part of this feature (the «Consentimientos» tab and later modules); the history has no «FECHA» of its own beyond when it was completed.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1–S7, S10 | inline · Risk item 2 (clinical data by permission) | pending | |
| T2 | S1–S3, S8 | inline | pending | |
| T3 | S4–S7 | inline | pending | |
| T4 | S9, S10 | inline | pending | |
| T5 | all | independent verifier (Risk item 2) | pending | |

T1 backend: table and API for the history (draft/complete, answers validated per section, signature, captured by). T2 frontend wizard shell, nav, pause, sections 0–4. T3 sections 5–9, signature, complete. T4 file card, summary, banners, dialog button.

## Log

- **L1 (2026-12-24, user):** "perfecto, ahora creoq ue el siguinete paso logico debería de ser el llenado de la historia clinica verdad?" then "ya corri la migración, ahorita lo que sigue vamos con la historia clinica porfvaor".
- **L2 (2026-12-24):** Read-only map of the design (bundle.js `Rl`, `Ybe`, `r3`, `BL`) and the PDF (13 pages; page 13 is the latest history page). The design has 10 sections (9 for «Hombre»); its README still says «seis». Spot check by the parent: section titles, «Guardar y salir», «Avance guardado», «Historia clínica guardada» and the confirmation text are in the bundle. Forecast: well over 400 authored lines (≈2000).
- **L3 (2026-12-24, user):** "ya sube la PR y porfvaor marca a codex review para que ya tengamos todo arriba y vamos por feauture subiendo las cosas porfvaor". Remote was empty: `main` created at the first commit a862eb3; PR #1 feat/foundation → main, PR #2 feat/clients → feat/foundation (retarget to main after #1 merges); «@codex review» commented on both. This feature goes up as its own PR when done.
