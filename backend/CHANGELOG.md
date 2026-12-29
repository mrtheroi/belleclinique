# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/),
y este proyecto sigue [Semantic Versioning](https://semver.org/lang/es/).

## [0.48.0] - 2026-12-29

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.47.0] - 2026-12-29

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.46.0] - 2026-12-29

### Agregado

- **Cancelar una venta**: Con el permiso «Eliminar» de Ventas, un motivo y la caja en la que se cobró todavía abierta
  - La venta sigue en la lista, deja de contar y sus productos vuelven a los lotes de los que salieron
- **Corte de caja**: Totales por forma de pago, efectivo esperado y cierre con el efectivo contado
  - Si el efectivo esperado cambió mientras se contaba, porque se cobró o canceló una venta en efectivo, avisa antes de cerrar
  - Requiere correr las migraciones (columnas nuevas en `sales` y `cash_registers`)

---

## [0.45.0] - 2026-12-29

### Agregado

- **Ventas**: Cobrar servicios y productos a un paciente, con descuento y forma de pago, y consultar las ventas de un día (`/api/sales`)
  - Los productos vendidos salen del inventario, primero del lote que caduca antes y nunca de uno caducado
  - Repetir un cobro cuya respuesta se perdió no cobra dos veces, y si un precio cambió avisa antes de cobrar
  - `/api/sale-options` trae lo que se puede vender en ese momento
  - Requiere correr las migraciones (tablas `sales` y `sale_lines`, y columna `sale_line_id` en `inventory_movements`)

---

## [0.44.0] - 2026-12-29

### Agregado

- **Caja**: Abrirla con su fondo inicial y consultar la que está abierta (`/api/cash-registers`); solo hay una abierta a la vez
  - Requiere correr las migraciones (tabla `cash_registers`)

---

## [0.43.0] - 2026-12-28

### Agregado

- **Inventario**: Precio de venta (`price`, en pesos) en los artículos que se venden
  - Requiere correr las migraciones (columna `price_cents` en `inventory_items`)

---

## [0.42.0] - 2026-12-28

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.41.0] - 2026-12-28

### Agregado

- **Inventario**: Artículos con tipo, unidad y mínimo, y su existencia por lote y caducidad (`/api/inventory-items`)
- **Movimientos de inventario**: Entradas y salidas con su motivo, sobre el lote que corresponde; queda registrado quién las hizo
  - Si la existencia cambió mientras se registraba, avisa en lugar de contar dos veces
  - Requiere correr las migraciones (tablas `inventory_items`, `inventory_lots` e `inventory_movements`)

---

## [0.40.0] - 2026-12-28

### Agregado

- La lista de pacientes dice, con permiso para ver expedientes, cómo va la historia clínica de cada uno (`clinical_history_status`) y si firmó el consentimiento de fotografías (`photos_consent_signed`)
- `filter[clinical_history]=incomplete` trae solo a quienes les falta completar la historia clínica, con su total

---

## [0.39.0] - 2026-12-28

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.38.0] - 2026-12-28

### Agregado

- **Fotos de las sesiones**: antes y después, de frente y de cada perfil, en un almacenamiento privado; se ven con enlaces que caducan a los 15 minutos
  - Solo se reciben si el paciente firmó el consentimiento de fotografías, y se guardan sin la ubicación ni los datos del teléfono
  - Se guardan derechas aunque el teléfono se haya sostenido de lado; requiere las extensiones `exif` y `gd` de PHP
  - Requiere correr `composer install` y las migraciones (tabla `session_photos`), y configurar las variables `AWS_*`

---

## [0.37.0] - 2026-12-28

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.36.1] - 2026-12-28

### Seguridad

- Actualizadas cuatro librerías con alertas de seguridad: `egulias/email-validator` 4.0.7, `league/commonmark` 2.12.0, `nesbot/carbon` 3.17.0 y `nette/utils` 4.1.7

---

## [0.36.0] - 2026-12-28

### Agregado

- **Consentimientos firmados en pantalla**: los tres del formato en papel (procedimiento, fotografías y colocación de producto), con su texto ya lleno para leerlo antes de firmar
  - El texto y la firma se guardan tal como se firmaron; un consentimiento firmado no se cambia ni se borra
  - La firma debe ser una imagen PNG que se pueda abrir; requiere la extensión `gd` de PHP
  - Requiere correr las migraciones (tabla `consents`) y configurar `CLINIC_PHYSICIAN_NAME` y `CLINIC_PHYSICIAN_LICENSE`

---

## [0.35.0] - 2026-12-28

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.34.0] - 2026-12-28

### Agregado

- **Sesiones del paciente**: `GET /api/clients/{client}/sessions` lista sus citas en curso o terminadas con lote, dosis y nota
  - `PUT /api/clients/{client}/sessions/{session}` registra esos datos; cambiar una sesión ya registrada pide también `records.update`
  - Requiere correr las migraciones (tabla `treatment_records`)

---

## [0.33.0] - 2026-12-28

### Agregado

- **Visitas del paciente**: Cada paciente incluye `visits_count` y `last_visit_on`, a partir de sus citas terminadas
  - Las citas pendientes, canceladas o a las que no asistió no cuentan

---

## [0.32.1] - 2026-12-28

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.32.0] - 2026-12-27

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.31.1] - 2026-12-27

### Corregido

- **Hora que ya pasó**: Agendar o reagendar hoy a una hora que ya pasó en la clínica se rechaza con «Esa hora ya pasó. Elige una más tarde.»
  - El minuto actual todavía cuenta: a las 10:00 se puede agendar a las 10:00

---

## [0.31.0] - 2026-12-27

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.30.0] - 2026-12-27

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.29.0] - 2026-12-27

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.28.0] - 2026-12-27

### Agregado

- **Reagendar cita**: `POST /api/appointments/{appointment}/reschedule` con `date`, `time` y `specialist_id`
  - Solo mientras está `pending` o `confirmed`; si no, «Esta cita ya no se puede reagendar.»
  - Las mismas reglas de agendar para el día, la hora y la especialista; su propia hora anterior no cuenta como choque
  - El cierre de las 18:00 se revisa con la duración que la cita guardó, aunque el servicio haya cambiado después
  - Vuelve a `pending` y conserva el servicio, la duración y el precio; la especialista a cargo del paciente no cambia
  - La especialista no puede reagendar (403)

### Cambiado

- **Reglas de día y hora**: Agendar y reagendar comparten las mismas reglas (`SchedulesInClinicHours`)

---

## [0.27.0] - 2026-12-27

### Agregado

- **Cancelar cita**: `PATCH /api/appointments/{appointment}` con `status: cancelled` («Cancelada»)
  - Desde `pending`, `confirmed` o `waiting`; desde cualquier otro estado responde «Esta cita ya no puede cambiar a ese estado.»
  - No se borra nada: la cita cancelada libera su hora para otra cita y ya no aparece en `GET /api/appointments`
  - Una cita cancelada de hoy no le da a la especialista acceso temporal al expediente
  - La especialista no puede cancelar (403), ni sus propias citas

---

## [0.26.0] - 2026-12-27

### Agregado

- **Acceso al expediente en cada cita**: `GET /api/appointments`, `POST /api/appointments` y `PATCH /api/appointments/{appointment}` traen `can_view_client`
  - Dice si quien consulta puede abrir el expediente del paciente, con la misma regla que protege el expediente (`clients.view` y el acceso temporal de la especialista el día de la cita, hasta que termina)
  - Se calcula con una sola consulta para toda la lista

---

## [0.25.0] - 2026-12-27

### Agregado

- **Pacientes de prueba**: `DemoClientsSeeder` agrega 100 pacientes inventados para probar el sistema
  - Mujeres y hombres con nombre y dos apellidos, teléfono de 10 dígitos, correo, dirección y ocupación; sin especialista asignada
  - Se corre a mano con `php artisan db:seed --class=DemoClientsSeeder`; no forma parte de `DatabaseSeeder`, así que una clínica real nunca los recibe
  - Necesita las dependencias de desarrollo (Faker), por eso no corre en producción

---

## [0.24.0] - 2026-12-27

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.23.1] - 2026-12-27

### Cambiado

- Sin cambios en el backend; la versión acompaña a la del frontend

---

## [0.23.0] - 2026-12-27

### Cambiado

- **Agendar sin paciente**: `POST /api/appointments` responde «Elige un paciente.» (antes «Elige un cliente.»), como en el diseño

---

## [0.22.0] - 2026-12-27

### Cambiado

- **Versión**: Sin cambios en la API; sube para seguir a la del frontend, que agrega el calendario y el panel de la agenda

---

## [0.21.0] - 2026-12-27

### Cambiado

- **Lista de especialistas**: `GET /api/specialists` ahora también responde a quien tiene `appointments.view`, porque arma las columnas de la agenda (antes solo `clients.view`)

---

## [0.20.0] - 2026-12-27

### Agregado

- **Expediente durante la cita de hoy**: Una especialista ve el expediente completo de un paciente que no está a su cargo mientras tiene con ella una cita de hoy, hasta que está Terminada o No asistió
  - Aparece en su lista de pacientes y ve datos, historia clínica y notas
  - Puede escribir notas de evolución y la historia clínica (si su rol tiene `records.create`)

### Seguridad

- **Solo a cargo**: Una especialista no edita los datos personales ni cambia la especialista a cargo de un paciente que solo atiende hoy (403)
- **Agendar**: Una especialista solo agenda a los pacientes a su cargo, para que una primera cita no le pase un paciente que solo atiende hoy

---

## [0.19.0] - 2026-12-27

### Agregado

- **Estados de la cita**: `PATCH /api/appointments/{appointment}` (`appointments.update`) con `status`
  - Avanza un paso a la vez: Por confirmar → Confirmada → En espera → En curso → Terminada; «No asistió» mientras está Por confirmar o Confirmada
  - No salta pasos ni regresa («Esta cita ya no puede cambiar a ese estado.»); si dos personas lo cambian a la vez, avanza una sola vez
- **Cambio de especialista («Atiende»)**: el mismo `PATCH` con `specialist_id`, mientras la cita está Por confirmar, Confirmada o En espera
  - La nueva especialista debe atender el área del servicio y estar libre a esa hora («Lucía Medina ya atiende a Sofía Ruiz a las 11:30.»); la especialista a cargo del paciente no cambia
  - No se cambian estado y especialista a la vez

### Seguridad

- **Citas de una especialista**: solo ve y mueve sus propias citas (las demás responden 404) y no puede reasignarlas

---

## [0.18.0] - 2026-12-27

### Agregado

- **Agenda**: Citas de un paciente con una especialista para un servicio, en un día y hora de la clínica
  - `POST /api/appointments` (`appointments.create`): la cita copia la duración y el precio del servicio y empieza «Por confirmar»
  - `GET /api/appointments?date=AAAA-MM-DD` (`appointments.view`): las citas del día en orden; una especialista ve solo las suyas
  - Abre de 9:00 a 18:00 en espacios de 15 minutos; cerrado los domingos; no se agenda en días pasados; la especialista debe atender el área del servicio
  - No se empalman dos citas de la misma especialista («Paola Ríos ya atiende a Ana López a las 11:00. Elige otra hora.»); «No asistió» libera la hora
  - Un paciente «Sin asignar» queda a cargo de la especialista de su primera cita, y el cambio queda en su historial

---

## [0.17.0] - 2026-12-27

### Cambiado

- **Versión**: Sin cambios en la API; sube para seguir a la del frontend, que agrega la ventana para crear y editar servicios

---

## [0.16.0] - 2026-12-27

### Cambiado

- **Versión**: Sin cambios en la API; sube para seguir a la del frontend, que agrega la pantalla de Servicios

---

## [0.15.0] - 2026-12-27

### Agregado

- **Servicios de ejemplo**: `ServiceSeeder` agrega los diez servicios del diseño, y `php artisan db:seed` lo corre junto al administrador inicial
  - No repite ninguno ni cambia los que la clínica ya editó

---

## [0.14.0] - 2026-12-27

### Agregado

- **Catálogo de servicios**: Nombre, área, duración en minutos y precio en pesos; se apagan y encienden, no se borran
  - `GET /api/services` (`services.view`), `POST /api/services` (`services.create`) y `PATCH /api/services/{service}` (`services.update`, también `is_active`)
  - Duración de 15 a 240 minutos, de 5 en 5; precio desde 0, con centavos; el nombre no se repite, sin importar mayúsculas ni acentos
  - Mensajes del diseño: «Escribe el nombre del servicio.», «Ya hay un servicio con ese nombre.», «Elige un área.», «De 15 a 240 minutos, de 5 en 5.», «Escribe el precio.»
- **Permisos**: Módulo «Servicios» («Catálogo, duración y precios») con ver, crear y editar

---

## [0.13.0] - 2026-12-27

### Cambiado

- **Versión**: Sin cambios en la API; sube para seguir a la del frontend, que muestra el historial de cambios de especialista

---

## [0.12.0] - 2026-12-27

### Agregado

- **Pacientes a cargo en la lista de especialistas**: `GET /api/specialists` agrega `patients`, cuántas pacientes tiene a cargo cada una, contadas en la misma consulta

---

## [0.11.0] - 2026-12-27

### Cambiado

- **Versión**: Sin cambios en la API; sube para seguir a la del frontend, que agrega la columna «A cargo» en Pacientes

---

## [0.10.0] - 2026-12-27

### Agregado

- **Invitar a una especialista**: `POST /api/users` acepta `specialist` con sus áreas y su cabina, y lo exige cuando el rol es Especialista
  - La invitación y el perfil se guardan juntos: si algo falla, no queda ninguno de los dos

### Cambiado

- **Reglas del perfil de especialista**: Invitar y editar usan las mismas reglas y los mismos mensajes

---

## [0.9.0] - 2026-12-27

### Agregado

- **Pacientes a cargo en la lista de usuarios**: `GET /api/users` agrega `specialist.patients`, cuántas pacientes tiene a cargo cada especialista, contadas en la misma consulta para todas las filas

---

## [0.8.0] - 2026-12-26

### Agregado

- **Lista de usuarios**: `GET /api/users` agrega `meta.specialists`, cuántas personas tienen perfil de especialista en todas las páginas

### Cambiado

- **Perfil de especialista**: Sin áreas responde «Elige al menos un área.», como en el diseño

---

## [0.7.1] - 2026-12-26

### Agregado

- **CORS para el frontend desplegado**: `config/cors.php` permite solo el origen de `FRONTEND_URL`, con credenciales, en `api/*` y `sanctum/csrf-cookie`

---

## [0.7.0] - 2026-12-26

### Agregado

- **Quitar como especialista**: `PATCH /api/users/{user}` con `specialist: null` ahora decide qué pasa con sus pacientes
  - Si tiene pacientes a cargo pide `hand_over_to`: el id de otra especialista con acceso, o `null` para dejarlas sin nadie; si falta responde «Elige quién se queda con sus pacientes.»
  - Cada paciente se mueve con su registro en el historial de cambios
  - Si su rol es «Especialista», pide un nuevo rol en `role` («Elige su nuevo rol.»)
  - Todo se guarda junto o no se guarda nada

### Cambiado

- **Quitar el perfil**: Ya no se le puede quitar el perfil a alguien con rol «Especialista» sin darle otro rol

---

## [0.6.0] - 2026-12-26

### Seguridad

- **Pacientes de cada especialista**: Quien tiene el rol «Especialista» solo ve a las pacientes que tiene a cargo
  - `GET /api/clients` (también al buscar) solo las trae a ellas, y `meta.page.total` solo las cuenta a ellas
  - Cualquier ruta `/api/clients/{client}` de otra paciente responde 404: expediente, corrección, notas, historia clínica y cambios de especialista
  - Administración y Asistente siguen viendo a todas, aunque tengan perfil de especialista

---

## [0.5.1] - 2026-12-26

### Corregido

- **Cambiar especialista**: Un `specialist_id` que no es texto responde «Elige a la especialista.» en lugar de un error 500
- **Historial de cambios**: Dos cambios casi al mismo tiempo quedan registrados uno después del otro; el cambio lee a la especialista actual del paciente con un bloqueo de fila

---

## [0.5.0] - 2026-12-26

### Agregado

- **Especialista a cargo**: Cada paciente tiene a lo sumo una especialista a cargo
  - `GET /api/clients` y `GET /api/clients/{client}` muestran `specialist: {id, name}` (o `null`); la lista la carga en una sola consulta
  - La especialista se identifica por su usuario, así su historial se conserva aunque se le quite el perfil
- **Cambiar especialista**: `POST /api/clients/{client}/specialist-changes` (`clients.update`) con `specialist_id` o `null` para dejarla sin nadie
  - Solo acepta a alguien con perfil de especialista y acceso activo
- **Historial de cambios**: `GET /api/clients/{client}/specialist-changes` (`clients.view`): de quién a quién, quién lo movió y cuándo, del más reciente al más antiguo
- **Especialistas**: `GET /api/specialists` (`clients.view`): quienes tienen perfil y acceso activo, con sus áreas y su cabina, por nombre
- **Migración**: Columna `clients.specialist_id` y tabla `client_specialist_changes` (requiere `php artisan migrate`)

---

## [0.4.1] - 2026-12-26

### Cambiado

- **Pacientes**: Los mensajes de error dicen «paciente» en lugar de «cliente»
  - «Ya hay un paciente con ese nombre.», «Falta la firma del paciente.» y «Confirma que el paciente leyó el resumen.»
  - El módulo de permisos se llama «Pacientes» en `GET /api/permissions` (`config/permissions.php`)
  - La API no cambia: los recursos siguen siendo `clients`

---

## [0.4.0] - 2026-12-26

### Agregado

- **Rol «Especialista»**: Nuevo rol junto a Administración y Asistente, para quien atiende pacientes con su propia cuenta
  - Empieza sin permisos; Administración se los asigna desde Roles
  - Migración `create_specialist_role` (requiere `php artisan migrate`)
- **Perfil de especialista**: Cualquier usuario, también de Administración, puede atender pacientes con sus áreas y su cabina
  - `PATCH /api/users/{user}` acepta `specialist: {areas, room}` para asignarlo o `specialist: null` para quitarlo
  - Áreas: `facial`, `injectable`, `body` (una o varias); cabina de hasta 100 caracteres
  - `GET /api/users` y la respuesta de `PATCH` muestran `specialist` (o `null`)
  - Migración: tabla `specialists` (requiere `php artisan migrate`)

---

## [0.3.0] - 2026-12-24

### Agregado

- **Historia clínica**: Una historia por cliente, que se guarda como avance o se completa con la firma del cliente
  - `GET /api/clients/{client}/clinical-history` (`records.view`); responde `data: null` si aún no hay historia
  - `PUT /api/clients/{client}/clinical-history` (`records.create`); corregir una historia completa también pide `records.update`
  - El avance acepta respuestas parciales o vacías
  - Completar pide motivo de consulta, cada enfermedad heredofamiliar y cada pregunta contestada; ginecoobstétricos no aplica a hombres
  - La firma se guarda como imagen PNG y nunca se devuelve; la respuesta solo dice si está firmada, quién capturó y cuándo
  - Límites de texto por respuesta: 255, 500, 2000 y 5000 caracteres
- **Migración**: Tabla `clinical_histories` (requiere `php artisan migrate`)

---

## [0.2.0] - 2026-12-24

### Agregado

- **Clientes**: Alta, lista, búsqueda, ficha y corrección de datos personales, con los datos de la historia clínica en papel
  - `GET /api/clients` paginado, con búsqueda literal por nombre o teléfono
  - `POST /api/clients` (`clients.create`): solo nombre, sexo y teléfono son obligatorios
  - `GET /api/clients/{client}` y `PATCH /api/clients/{client}` (`clients.update`)
  - Sexo hombre o mujer, fecha de nacimiento y teléfono de 10 dígitos
  - Alergias como pregunta de sí o no con su detalle, solo para quien tiene `records.view`
- **Notas de evolución**: Notas en el expediente del cliente, con autora y fecha de la clínica
  - `GET /api/clients/{client}/notes` (`records.view`) y `POST /api/clients/{client}/notes` (`records.create`)
  - Las notas no se editan ni se borran

### Corregido

- **Alergias**: El texto de la alergia se guarda también cuando el «sí» llega como `1` o `"1"`

---

## [0.1.0] - 2026-12-24

### Agregado

- **Acceso**: Inicio y cierre de sesión con Sanctum SPA (cookie de sesión y CSRF)
  - `POST /api/login`, `POST /api/logout`, `GET /api/me`
  - El usuario actual incluye su rol y sus permisos
  - Seeder del administrador inicial a partir de `CLINIC_ADMIN_NAME`, `CLINIC_ADMIN_EMAIL` y `CLINIC_ADMIN_PASSWORD`
- **Usuarios**: Alta por invitación, cambio de rol y de acceso
  - `GET /api/users` paginado, con `meta.active` (personas con acceso)
  - `POST /api/users` envía la invitación por correo; `POST /api/users/{user}/invitation` la reenvía
  - `POST /api/invitations/accept` crea la contraseña desde el enlace del correo
  - `GET /api/users/{user}`, `PATCH /api/users/{user}` (rol y acceso; nadie puede quitarse el acceso ni el rol a sí mismo)
  - Correo de invitación con la marca Belle Clinique, enviado con Resend
- **Roles y permisos**: Permisos por rol, con cuatro acciones por módulo (ver, crear, editar, eliminar)
  - `GET /api/roles`, `GET /api/roles/{role}` (con el número de personas en cada rol)
  - `PUT` y `DELETE /api/roles/{role}/permissions/{permission}`
  - `GET /api/permissions` con el catálogo de permisos
  - Administración siempre tiene acceso completo y no se puede editar
- **JSON:API**: Todo el contrato sigue la especificación JSON:API
  - Peticiones como documentos `data.type` / `data.attributes`
  - Recursos con `links.self` y relación `roles` mediante `?include=roles`
  - Paginación con `page[number]` y `page[size]`, `meta.page` y `links`
  - Errores como documentos de error con `source.pointer`

### Seguridad

- **Bloqueo de intentos**: Tras tres intentos fallidos el acceso se bloquea un minuto por correo e IP
- **Sesiones**: Una cuenta suspendida pierde el acceso aunque tenga la sesión abierta
- **Correos sin mayúsculas**: El inicio de sesión no distingue mayúsculas en el correo
- **Errores 404**: No revelan el nombre interno de los modelos
