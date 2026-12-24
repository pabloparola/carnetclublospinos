# Spec: roles-y-control-acceso

## Requirements & Scenarios

### 1. Catálogo multi-rol y matriz de permisos
- **Given:** Un usuario tiene un perfil en `usuarios/{uid}` con `roles: string[]` y `deportesAsignados: string[]`.
- **When:** Se evalúa `hasPermission(roles, permission)` o `canManageSport(profile, deporte)`.
- **Then:**
  - `admin` tiene acceso a todos los permisos y deportes.
  - `administrativo` puede aprobar/editar socios, aprobar fotos, realizar baja lógica (`SOCIOS_BAJA`) y editar templates de mail, pero **no** puede eliminar físicamente socios (`SOCIOS_DELETE`) ni gestionar roles (`ROLES_MANAGE`).
  - `cajero` puede consultar socios y gestionar cuotas/pagos (`CUOTAS_MANAGE`), sin permisos administrativos ni deportivos.
  - `manager` puede gestionar categorías y asistencias únicamente de los deportes presentes en `deportesAsignados` (`RUGBY`, `HOCKEY`), y validar carnets (`CARNET_VALIDATE`).
  - `portero` solo tiene permiso de validación/escaneo de carnet (`CARNET_VALIDATE`).
  - `socio` solo accede a su propio carnet (`/dashboard`) y carga de foto propia.

### 2. Guardia de rutas por rol/permiso
- **Given:** Un usuario autenticado con rol `['socio']` intenta navegar a `/admin/socios`, `/admin/templates-mail` o `/admin/usuarios`.
- **When:** Se ejecuta `router.beforeEach`.
- **Then:** El router bloquea el acceso y redirige a `/dashboard?denied=1`.
- **Given:** Un usuario con rol `['administrativo']` navega a `/admin/socios` vs `/admin/usuarios`.
- **Then:** Accede a `/admin/socios` (con botón **Dar de baja** pero sin botón **Eliminar**), y es bloqueado en `/admin/usuarios`.
- **Given:** Un usuario con rol `['admin']` navega a `/admin/usuarios` y `/admin/socios`.
- **Then:** Accede a ambas pantallas y puede asignar/quitar roles múltiples y deportes de `manager`.

### 3. Reglas de seguridad en Firestore (`firestore.rules`)
- **When:** Un usuario no `admin` intenta modificar `roles` en `usuarios/{uid}` o eliminar físicamente un documento en `socios`.
- **Then:** Firestore rechaza la operación.
- **When:** Un nuevo usuario se registra.
- **Then:** Solo puede crear su propio `usuarios/{uid}` con `roles == ['socio']` y `activo == true`.
