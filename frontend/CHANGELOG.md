# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/),
y este proyecto sigue [Semantic Versioning](https://semver.org/lang/es/).

## [0.48.0] - 2026-12-29

### Agregado

- **Nueva venta**: Cobrar servicios y productos a un paciente, con descuento y forma de pago
  - Si un producto ya no alcanza o un precio cambió, lo dice y no cobra nada
  - Si se pierde la conexión al cobrar, volver a intentarlo no cobra dos veces

### Corregido

- **Buscar paciente**: Al cobrar y al agendar, dice «Buscando…» mientras llega la respuesta; antes podía decir que nadie coincidía sin haber terminado

---

## [0.47.0] - 2026-12-29

### Agregado

- **Ventas y caja**: Abrir la caja con su fondo inicial y ver las ventas del día, con su total
- **Cancelar una venta**: Con el permiso «Eliminar» de Ventas y un motivo, mientras siga abierta la caja en la que se cobró
  - La venta sigue en la lista como «Cancelada» y no cuenta en el total

---

## [0.46.0] - 2026-12-29

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.45.0] - 2026-12-29

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.44.0] - 2026-12-29

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.43.0] - 2026-12-28

### Agregado

- **Inventario**: Los artículos de tipo «Venta» llevan su precio; sin precio no se ofrecerán en Ventas
- **Movimientos de inventario**: Avisa si el lote elegido ya caducó y propone el motivo «Caducado»

---

## [0.42.0] - 2026-12-28

### Agregado

- **Inventario**: Artículos con sus lotes, caducidad, existencia y estado: agotado, bajo mínimo, por caducar o disponible
  - Se filtra lo que hay que resurtir y lo que está por caducar (45 días o menos), y se busca por artículo o lote
  - Con permiso, se agregan y corrigen artículos y se registran entradas y salidas; en las salidas se elige el lote
  - Si alguien más movió el artículo mientras tanto, avisa antes de registrar

---

## [0.41.0] - 2026-12-28

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.40.0] - 2026-12-28

### Agregado

- **Expedientes**: Lista de todos los pacientes con el avance de su historia clínica, sus alergias, los consentimientos por firmar, la última visita y las visitas; arriba, cuántas historias clínicas faltan por completar
  - Desde ahí se abre el expediente o se captura la historia clínica
  - No aparece en el menú de los especialistas, que ven a sus pacientes en «Pacientes»

---

## [0.39.0] - 2026-12-28

### Agregado

- **Fotos del paciente**: La pestaña «Fotos» del expediente muestra cada sesión con sus fotos de antes y después, de frente y de cada perfil
  - Se agregan desde un archivo o con la cámara de la tableta o el teléfono, y se reducen antes de enviarlas
  - Si falta el consentimiento de fotografías, lo avisa y no permite agregarlas
  - Al abrir una foto se puede reemplazar, con permiso para editar expedientes

---

## [0.38.0] - 2026-12-28

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.37.0] - 2026-12-28

### Agregado

- **Consentimientos del paciente**: La pestaña «Consentimientos» del expediente muestra los firmados con su fecha, y avisa mientras falte el de fotografías
  - «Nuevo consentimiento» llena el de procedimiento, fotografías o colocación de producto; el paciente lee el texto y firma en la pantalla
  - «Ver» abre el texto y la firma tal como quedaron

---

## [0.36.1] - 2026-12-28

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.36.0] - 2026-12-28

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.35.0] - 2026-12-28

### Agregado

- **Sesiones del paciente**: La pestaña «Sesiones» del expediente muestra cada cita en curso o terminada con su fecha, servicio, quién atendió, lote y dosis, y nota
  - «Registrar» captura el lote, la dosis y la nota, también mientras la cita está en curso; «Editar» corrige lo ya registrado
  - Si alguien más guardó la sesión mientras tanto, lo avisa en lugar de sobrescribirla

### Cambiado

- «Sesiones», «Fotos» y «Consentimientos» solo aparecen para quien puede ver expedientes

---

## [0.34.0] - 2026-12-28

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.33.0] - 2026-12-28

### Agregado

- **Visitas**: La lista de pacientes muestra la fecha de la última visita y cuántas lleva cada paciente, y «Datos personales» también dice cuántas
  - Una visita es una cita «Terminada»; sin ninguna, sigue diciendo «Primera visita»

---

## [0.32.1] - 2026-12-28

### Corregido

- **Nuevo paciente**: Mientras se guarda, el diálogo ya no se cierra con Escape, con la X ni con un clic fuera
  - Antes, al reabrirlo, la respuesta del primer guardado cerraba el formulario nuevo y se perdía lo capturado

---

## [0.32.0] - 2026-12-27

### Agregado

- **Horas que ya pasaron**: En «Nueva cita» y «Reagendar cita», si la fecha es hoy, «Hora» ofrece solo las que no han pasado en la clínica
  - El cuarto de hora actual todavía se ofrece, como lo acepta el servidor
  - La hora ya elegida sigue en la lista aunque haya pasado, para que el campo no quede vacío

---

## [0.31.1] - 2026-12-27

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.31.0] - 2026-12-27

### Agregado

- **Cita de hoy**: En la lista de pacientes y en el expediente, de la agenda de hoy en la clínica
  - Lista: la hora y el estado de la cita, o «Sin cita»
  - Expediente: la hora, el estado, el servicio y quién la atiende (la especialista no ve su propio nombre), o «No tiene cita hoy.»
  - Con varias citas hoy, la primera que sigue por atender; si todas pasaron, la primera del día
  - Solo para quien puede ver la agenda (`appointments.view`)

---

## [0.30.0] - 2026-12-27

### Agregado

- **Reagendar cita**: En el detalle de la cita, mientras está «Por confirmar» o «Confirmada»
  - Para quien puede cambiar citas (`appointments.update`); la especialista no lo ve
  - La misma ventana pasa a «Reagendar cita»: Paciente y Servicio fijos; Fecha, Hora y Especialista como en «Nueva cita»
  - Quién está libre a esa hora no cuenta la propia cita que se mueve
  - Si su especialista ya no atiende el área y solo una la atiende, pasa a ella
  - «Reagendar cita» se activa hasta que algo cambia; el motivo de un rechazo sale en su campo; «Cancelar» regresa al detalle
  - Aviso «Cita de {paciente} movida al {día} a las {hora} con {especialista}»

### Cambiado

- **Fecha, hora y especialista**: «Nueva cita» y «Reagendar cita» comparten los mismos campos (`schedule-fields.tsx`)

---

## [0.29.0] - 2026-12-27

### Agregado

- **Cancelar cita**: En el detalle de la cita, mientras está «Por confirmar», «Confirmada» o «En espera»
  - Para quien puede cambiar citas (`appointments.update`); la especialista no lo ve
  - Pregunta antes: «¿Cancelar la cita de {paciente}?» / «Las {hora} con {especialista} quedan libres para otra cita.», con «Volver» y «Cancelar cita»
  - Aviso «{paciente}: cancelada»; la cita sale de la agenda y su hora queda libre
- **Estado Cancelada**: En gris y con el ícono de calendario tachado, como en el diseño

---

## [0.28.0] - 2026-12-27

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.27.0] - 2026-12-27

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.26.0] - 2026-12-27

### Agregado

- **Detalle de la cita**: Al hacer clic en una cita de la agenda se abre en un modal
  - Paciente, día y hora, estado y área; Servicio, Duración, Atiende, Lugar y Precio
  - El siguiente paso («Confirmar cita», «Registrar llegada», «Iniciar atención», «Terminar cita») y «Marcar que no asistió» antes de que llegue, con `appointments.update`; aviso «{paciente}: {estado}»
  - «Atiende» pasa la cita a otra especialista del área mientras no empieza, con «(ocupada)» junto a las que tienen otra cita a esa hora; aviso «Ahora la atiende {especialista}»; la especialista no lo ve
  - «Abrir expediente» solo cuando el servidor dice que se puede abrir (`can_view_client`), así la especialista no lo ve en citas que ya no le dan acceso; los errores del servidor aparecen en el modal

### Corregido

- **Íconos de los estados**: Los del diseño (Por confirmar ya no se ve como un círculo vacío)
- **Ícono en la cita**: Centrado de arriba abajo en todo el bloque

---

## [0.25.0] - 2026-12-27

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.24.0] - 2026-12-27

### Agregado

- **Quién está libre en Nueva cita**: Cada especialista del área dice «Libre» u «Ocupada hasta HH:MM» a la hora elegida, con la misma regla de choques del servidor (las citas «No asistió» no cuentan); la que está a cargo agrega «, a cargo del paciente»
- **Resumen de la cita**: «{especialista}, {cabina}» con el precio del servicio; si la atiende otra especialista, «{a cargo} es su especialista a cargo. {especialista} podrá ver su expediente el día de la cita, hasta que termine.»
- **Agendar desde Horas libres**: Cada hueco del panel es «Agendar a las HH:MM» y abre Nueva cita en ese día y esa hora, para quien puede agendar

---

## [0.23.1] - 2026-12-27

### Corregido

- **Nueva cita al cambiar de paciente**: Se elige la especialista a cargo del nuevo paciente, en lugar de la que se había elegido para el anterior
- **Búsqueda de pacientes que falla**: «No pudimos conectar con el sistema. Inténtalo de nuevo en unos minutos.» con «Reintentar», en lugar de no mostrar nada

---

## [0.23.0] - 2026-12-27

### Agregado

- **Nueva cita**: Agendar desde la agenda, como en el diseño («La duración y el precio salen del servicio.»)
  - Se ofrece a quien puede agendar, ver pacientes y ver servicios (`appointments.create`, `clients.view`, `services.view`)
  - «Paciente» se busca por nombre o teléfono, con la misma búsqueda de la lista de pacientes
  - «Servicio» solo con los que se ofrecen; «Fecha» empieza en el día de la agenda (o hoy si es un día pasado) y «Hora» a las 15:00
  - «Especialista» cuando varias atienden el área, con la que está a cargo ya elegida; la única del área se elige sola
  - «Ninguna especialista atiende {área}. Administración puede asignar esa área en Usuarios.» y no se agenda
  - Errores del servidor junto a cada campo; aviso «Cita agendada para {paciente} a las {hora} con {especialista}» y la agenda pasa al día de la cita
  - Si los servicios no cargaron, «Nueva cita» avisa «No pudimos conectar con el sistema. Inténtalo de nuevo en unos minutos.» y los vuelve a pedir

---

## [0.22.0] - 2026-12-27

### Agregado

- **Calendario de la agenda**: El botón de fecha («Hoy» o «28 dic») abre el calendario de shadcn en español, con los domingos cerrados
  - Dependencia nueva: `react-day-picker`, en la que se basa el calendario de shadcn
- **Panel de la agenda** con una sola columna, como en el diseño
  - «Sigue»: quién viene ahora, primero la que está en espera; solo hoy («No quedan citas por hoy.»)
  - «Horas libres»: huecos de 30 minutos o más desde ahora, redondeado al cuarto de hora; una cita «No asistió» libera su hora («Este día ya pasó.», «No quedan huecos este día.»); el domingo no ofrece horas («La clínica no abre los domingos.»)

---

## [0.21.0] - 2026-12-27

### Agregado

- **Agenda del día** (`/agenda`): Una columna por especialista con sus citas de 9:00 a 18:00, como en el diseño
  - Título «Martes 22 de diciembre» y resumen «2 citas, 1 por confirmar»; «Tu agenda: » para una especialista, que solo ve su columna
  - «Día anterior», «Hoy» y «Día siguiente», sin domingos
  - Filtro «Área» cuando hay más de una columna («Ninguna especialista atiende inyectables.»)
  - Citas en su hora con el color de su área; «No asistió» tachada; línea de la hora actual en el día de hoy
  - Quien ya no es especialista conserva su columna ese día («Ya no es especialista»)
  - El día y la hora actual siguen el reloj de la clínica (America/Mexico_City), aunque la computadora esté en otra zona horaria
  - Una cita que se agenda a la hora de una «No asistió» aparece al lado, sin taparla
  - Avisos de día sin citas y de clínica sin especialistas

---

## [0.20.0] - 2026-12-27

### Cambiado

- **Versión**: Sin cambios en el frontend; sube para seguir a la del backend, que abre el expediente a la especialista durante la cita de hoy

---

## [0.19.0] - 2026-12-27

### Cambiado

- **Versión**: Sin cambios en el frontend; sube para seguir a la del backend, que agrega los estados de la cita y el cambio de especialista

---

## [0.18.0] - 2026-12-27

### Cambiado

- **Versión**: Sin cambios en el frontend; sube para seguir a la del backend, que agrega la agenda

---

## [0.17.0] - 2026-12-27

### Agregado

- **Ventana de servicio**: «Nuevo servicio» para quien tiene `services.create`, y «Editar servicio» desde el nombre para quien tiene `services.update`
  - Campos «Nombre», «Área», «Duración (minutos)» (60 de inicio) y «Precio (pesos)»; un servicio nuevo toma el área de la pestaña abierta
  - Avisa «X ya se puede agendar» o «Servicio actualizado»; los errores del servidor aparecen bajo cada campo, y cualquier otro falla dentro de la ventana
  - «Ninguna especialista atiende esta área todavía.» cuando el área elegida no tiene especialista; solo para quien puede ver pacientes

---

## [0.16.0] - 2026-12-27

### Agregado

- **Pantalla de Servicios**: `/servicios`, en el grupo «Configuración» del menú, para quien tiene `services.view`
  - Subtítulo «N activos de M», búsqueda «Buscar servicio» sin importar mayúsculas ni acentos, y pestañas «Todos», «Faciales», «Inyectables» y «Corporales» con su cuenta
  - Columnas Servicio, Área, Duración («60 min»), Precio («$950», «$1,250.50» con centavos) y Estado
  - Con `services.update`, un interruptor por servicio; avisa «X ya se puede agendar» o «X ya no se ofrece.», y si no se guarda lo deja como estaba
  - Mensajes «Ningún servicio coincide con “X”.» y «Todavía no hay servicios en esta área.»

---

## [0.15.0] - 2026-12-27

### Cambiado

- **Versión**: Sin cambios en el frontend; sube para seguir a la del backend, que agrega los servicios de ejemplo

---

## [0.14.0] - 2026-12-27

### Cambiado

- **Versión**: Sin cambios en el frontend; sube para seguir a la del backend, que agrega el catálogo de servicios. La pantalla de Roles ya muestra el módulo «Servicios», porque lo toma del backend

---

## [0.13.0] - 2026-12-27

### Agregado

- **Historial de cambios de especialista**: La tarjeta «Especialista a cargo» muestra los últimos tres cambios, el más reciente primero, y «Ver los N cambios» para verlos todos
  - «Se asignó a Y», «Se quitó a X» o «X → Y», con la fecha y quién lo hizo
- **Datos personales**: «Especialista a cargo» con su nombre o «Sin asignar», y «Último cambio: fecha, quién»

---

## [0.12.0] - 2026-12-27

### Agregado

- **Especialista a cargo en el expediente**: Tarjeta con su nombre, sus áreas y su cabina, o «Todavía no tiene…» si nadie la tiene a cargo
  - «Asignar especialista» o «Cambiar especialista» para quien puede editar pacientes; una especialista nunca lo ve
  - El diálogo muestra a cada especialista con cuántas pacientes tiene, marca «A cargo ahora» y ofrece «Dejar sin especialista a cargo»
  - Explica quién verá su historial y quién dejará de verlo, y avisa «X ahora está a cargo de Y» o «X quedó sin especialista a cargo»
  - Si el cambio no se guarda, lo dice dentro del diálogo

---

## [0.11.0] - 2026-12-27

### Agregado

- **Pacientes**: Columna «A cargo» con la especialista que tiene a cargo a cada paciente, o «Sin asignar»

---

## [0.10.0] - 2026-12-27

### Agregado

- **Invitar a una especialista**: Al elegir el rol Especialista, la invitación pide «Áreas que atiende» y «Cabina o consultorio», y muestra sus errores en su lugar
- **Roles**: Aviso «Una especialista solo ve lo suyo» en el rol Especialista

### Cambiado

- **Campos del perfil de especialista**: Las áreas y la cabina son los mismos campos al invitar y al editar

---

## [0.9.0] - 2026-12-27

### Agregado

- **Quitar como especialista**: Desde «Editar especialista», con «N pacientes a su cargo»
  - «Pasar sus N pacientes a» otra especialista o «Dejarlos sin especialista a cargo»
  - «Nuevo rol de su cuenta» (Asistente o Administración) cuando su rol es Especialista
  - Muestra «Elige quién se queda con sus pacientes.» y «Elige su nuevo rol.» en su lugar, y avisa «X ya no es especialista» al terminar

### Cambiado

- **Rol Especialista**: Elegirlo para alguien sin perfil abre primero el diálogo de áreas y cabina; el rol y el perfil se guardan juntos

---

## [0.8.0] - 2026-12-26

### Agregado

- **Especialistas en Usuarios**: Columna «Especialista» con sus áreas (Faciales, Inyectables, Corporales) y su cabina
  - «Marcar como especialista» para quien tiene acceso y «Editar especialista» para quien ya lo es
  - Diálogo con «Áreas que atiende» y «Cabina o consultorio»; avisa «También la usa …» si otra especialista tiene esa cabina
  - El subtítulo cuenta a las especialistas de todas las páginas: «3 activos de 4, 1 especialista»
  - El aviso de cabina compartida revisa a todas las especialistas, no solo las de la página
  - Si guardar falla por algo que el formulario no puede señalar en un campo, el diálogo avisa «No pudimos guardar los datos. Inténtalo de nuevo.»

### Cambiado

- **Usuarios**: El último acceso se muestra debajo del estado, como en el diseño

---

## [0.7.1] - 2026-12-26

### Agregado

- **Dirección del backend**: `VITE_API_URL` indica a qué backend llama un build desplegado; sin ella, las peticiones siguen siendo relativas para el proxy de Vite en desarrollo

---

## [0.7.0] - 2026-12-26

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.6.0] - 2026-12-26

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.5.1] - 2026-12-26

### Cambiado

- Sin cambios en el frontend; la versión acompaña a la del backend

---

## [0.5.0] - 2026-12-26

### Cambiado

- **Contrato de pacientes**: El documento de un paciente trae `specialist` (la especialista a cargo o `null`); las pantallas lo mostrarán en la siguiente versión

---

## [0.4.1] - 2026-12-26

### Cambiado

- **Pacientes**: Toda la aplicación dice «paciente» y «pacientes» en lugar de «cliente» y «clientes»: menú, pantallas, botones, avisos y el módulo en Roles
- **Direcciones**: `/clientes` pasa a `/pacientes`, `/pacientes/$clientId` y `/pacientes/$clientId/historia`

---

## [0.4.0] - 2026-12-26

### Agregado

- **Rol «Especialista»**: Se puede elegir en Usuarios y aparece en Roles para darle permisos

---

## [0.3.0] - 2026-12-24

### Agregado

- **Captura de la historia clínica** (`/clientes/$clientId/historia`): El formulario en papel, sección por sección, como en el diseño
  - Heredofamiliares, no patológicos, patológicos, luz y medicamentos, piel, ginecoobstétricos, médico estéticos, motivo, valoración médica, y revisión y firma
  - «Guardar y salir» guarda el avance; a los hombres no se les pregunta ginecoobstétricos
  - Revisión con el resumen, la firma del cliente en pantalla y su confirmación
- **Historia en el expediente**: Tarjeta con el estado de la historia y avisos para la especialista antes de atender

### Corregido

- **Guardados**: Solo un guardado a la vez, y las respuestas se bloquean mientras se guarda
- **Datos actuales**: La captura arranca de la historia que tiene el servidor, no de una copia vieja
- **Errores**: Si la historia no carga, se dice en el expediente y en la captura, con «Reintentar»; si el servidor rechaza una respuesta, se lleva a su sección y se muestra qué corregir

---

## [0.2.0] - 2026-12-24

### Agregado

- **Clientes** (`/clientes`): Lista con las columnas del diseño, búsqueda y alta de cliente
  - Formulario con los datos personales de la historia clínica, sexo y pregunta de alergias
  - Teléfono con máscara y máximo 10 dígitos; edad calculada desde la fecha de nacimiento
  - Diálogo de datos personales, con edición para quien tiene `clients.update`
- **Expediente** (`/clientes/$clientId`): Ficha del cliente con el acceso a la historia clínica
- **Notas de evolución**: Escribir y leer notas en el expediente, según los permisos de expedientes

### Corregido

- **Guardados lentos**: Mientras se guarda un cliente, el formulario se bloquea y el diálogo de edición no se puede cerrar
- **Notas**: Lo que se escribe mientras se guarda una nota ya no se pierde
- **Error al cargar notas**: Se muestra «No pudimos cargar las notas.» con «Reintentar»

---

## [0.1.0] - 2026-12-24

### Agregado

- **Base de la aplicación**: React 19, TypeScript estricto, TanStack Router y Query, shadcn/ui, Tailwind 4 y Zod
  - Diseño de Belle Clinique: colores, tipografía Jost y menú lateral flotante
  - Pantalla de reintento cuando no se puede conectar con el sistema
- **Acceso**: Pantalla de inicio de sesión (`/login`) y cierre de sesión desde el menú de la cuenta
  - Las rutas internas mandan al login a quien no tiene sesión
  - Mensaje del bloqueo tras tres intentos fallidos
- **Menú por permisos**: Cada persona solo ve los módulos que su rol puede ver
  - Los permisos se actualizan al volver a la ventana, sin recargar
- **Usuarios** (`/usuarios`): Lista paginada, invitación por correo, reenvío de invitación, cambio de rol y de acceso
- **Invitación** (`/invitacion`): Página para crear la contraseña desde el correo
- **Roles y permisos** (`/roles`): Tabla de permisos por rol y módulo, con cambios inmediatos que se guardan en orden
- **JSON:API**: Cliente de la API que lee y escribe documentos JSON:API, incluidos los errores de validación

### Seguridad

- **Cambio de cuenta**: Al cerrar sesión, o cuando la sesión vence, se borra del navegador todo lo que vio la cuenta anterior
