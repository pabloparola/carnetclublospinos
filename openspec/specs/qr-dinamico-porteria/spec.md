# Spec: qr-dinamico-porteria

## Requirements & Scenarios

### 1. QR Dinámico rotativo en Carnet Digital (`/dashboard`)
- **Given:** Un socio autenticado visualiza su carnet en `/dashboard`.
- **Then:** El QR muestra un token dinámico firmado `CLP1|<uid>|<slot>|<sig8>` que rota automáticamente cada 60 segundos junto a un indicador visual de segundos restantes.
- **And:** Si el dispositivo pierde conexión, el carnet puede seguir mostrando el último perfil cacheado y rotar su QR dinámico offline.

### 2. Validación anti-plagio en Portería (`/porteria`)
- **Given:** Un usuario con permiso `CARNET_VALIDATE` (`portero`, `manager`, `cajero`, `administrativo`, `admin`) accede a `/porteria`.
- **When:** Escanea un QR dinámico vigente (ventana actual o ±1 minuto) de un socio activo con código asignado.
- **Then:** Muestra la `fotoAprobada` del socio, datos de identidad, actividad/grupo familiar y semáforo:
  - **ACCESO HABILITADO** (verde) si está al día, a vencer o exento Colaborador.
  - **ACCESO CON AVISO — DEUDA VENCIDA** (ámbar) si tiene deuda vencida (1–2 meses).
  - **ACCESO RESTRINGIDO — EN MORA** (rojo) si tiene deuda en mora (3+ meses, incluida deuda familiar).
  - **ACCESO DENEGADO** (rojo) si el socio está `pendiente_aprobacion`, `baja`, `rechazado` o sin código asignado.
- **When:** Se escanea un QR de hace más de 2 minutos (captura de pantalla) o con firma adulterada.
- **Then:** El sistema rechaza la validación alertando **QR VENCIDO (posible captura de pantalla)** o **QR INVÁLIDO / ADULTERADO**.
- **When:** El portero ingresa DNI o N° de socio manualmente.
- **Then:** Busca al socio en Firestore y presenta la misma validación completa de identidad y deuda.

### 3. Registro inmutable de ingresos y RBAC
- **Given:** Un socio fue validado en `/porteria`.
- **When:** El portero pulsa **Registrar ingreso**.
- **Then:** Se crea un registro inmutable en `accesos_porteria` (`allow update, delete: if false`) con el portero responsable, fecha, hora, resultado y método de validación, actualizando el contador y listado de ingresos del día.
- **Given:** Un usuario con rol `socio` intenta acceder a `/porteria`.
- **Then:** El router bloquea el acceso y redirige a `/dashboard?denied=1`.
