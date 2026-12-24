# Proposal: roles-y-control-acceso

## Intent

Implementar un sistema formal de **Roles y Control de Acceso (RBAC multi-rol)** para Club Los Pinos que refleje las funciones reales del club y proteja tanto las rutas de la aplicación como los datos en Cloud Firestore, eliminando el acceso abierto actual donde cualquier usuario autenticado puede acceder a `/admin/socios`, `/admin/templates-mail` o modificar documentos de otros socios.

## Scope

### In Scope
- **Modelo de identidad y permisos (`usuarios/{uid}` en Firestore):**
  - Documento indexado por `uid` de Firebase Auth con: `{ uid, mail, roles: string[], socioId, deportesAsignados: string[], activo: boolean, createdAt, updatedAt }`.
  - Soporte **multi-rol** (un mismo usuario puede tener varios roles simultáneos, ej. `['socio', 'manager']`).
- **6 Roles oficiales y matriz centralizada de permisos (`src/services/auth/permissions.js`):**
  1. `socio`: acceso a su propio carnet (`/dashboard`), carga de foto (pendiente de aprobación), consulta de sus cuotas/estado y cierre de sesión.
  2. `portero`: control de acceso — solo lectura/escaneo de carnet QR para verificar identidad, estado (`activo`) y situación de deuda.
  3. `manager`: entrenadores/managers deportivos **acotados por deporte** (`deportesAsignados`: `RUGBY`, `HOCKEY`) — listar padrón de su deporte, habilitar/deshabilitar socios en categorías deportivas (incl. M19→Plantel Superior y Veteranos), tomar/editar asistencia (ventana de 15 días) y validar carnets.
  4. `cajero`: tesorería — consultar socios/cuotas, registrar pagos y actualizar deuda según tarifas vigentes (sin baja/borrado ni cambio de roles).
  5. `administrativo`: secretaría — aprobar registraciones y asignar número de socio (`1000+`), aprobar/rechazar fotos de carnet, editar datos personales, procesar **baja lógica** (`estado: 'baja'` conservando historial) y editar templates de mail.
  6. `admin`: superadministrador / Comisión Directiva — acceso total, gestión de roles y alcance de deporte de usuarios, eliminación definitiva de registros, configuración de tarifas/actividades/numerador.
- **Servicio y store reactivo de sesión/roles (`src/services/auth/UserAccessService.js` y `src/stores/user/useUserAccess.js`):**
  - Carga `usuarios/{uid}` al autenticar (con creación automática de perfil base `roles: ['socio']` en `RegistroSocioService.registrarSocio()` y fallback seguro para socios existentes sin doc en `usuarios`).
  - Helpers `hasRole(role)`, `hasAnyRole(roles)`, `can(permission)` y `canManageSport(deporte)`.
- **Protección de rutas (`src/router/index.js`):**
  - Meta `allowedRoles` / `requiredPermission` en rutas protegidas (`/admin/socios`, `/admin/templates-mail`, `/admin/usuarios`, futuras `/manager/*`, `/caja/*`, `/porteria/*`).
  - Vista de acceso denegado o redirección controlada a `/dashboard` con mensaje claro cuando el usuario está logueado pero no tiene el rol requerido.
- **Actualización de UI de administración:**
  - En `AdminSocios.vue`: agregar acción **Dar de baja** (`estado: 'baja'`, disponible para `administrativo` y `admin`) y mostrar **Eliminar definitivamente** únicamente a `admin`.
  - Nueva vista `AdminUsuarios.vue` (`/admin/usuarios`, exclusiva de `admin`) para buscar usuarios y asignar/quitar roles (multi-rol) y `deportesAsignados` para `manager`.
- **Reglas de seguridad reales en `firestore.rules`:**
  - Helpers `userRoles()`, `hasRole(r)`, `hasAnyRole(list)` leyendo `get(/databases/$(database)/documents/usuarios/$(request.auth.uid))`.
  - Protección estricta contra auto-escalamiento en `usuarios/{uid}` (un usuario común solo puede crear su doc propio con `roles == ['socio']` y nunca modificar `roles`).
  - Reglas diferenciadas por colección (`socios`, `contadores`, `mail_templates`, `mail`, `cuotas`, `asistencias`, `tarifas`, `actividades`).
- **Tests unitarios y funcionales en Vitest (`npm test`):**
  - Pruebas de la matriz de permisos (`permissions.spec.js`), del router guard por roles y de baja lógica vs. eliminación definitiva.

### Out of Scope
- Migración a Firebase Auth Custom Claims con Cloud Functions (se mantiene 100% compatible con plan Spark; puede agregarse luego si se pasa a Blaze).
- Implementación completa de las pantallas de Caja (`/caja`), Manager (`/manager`) y Escáner de Portería (`/porteria`) — quedarán preparadas las rutas/permisos para los próximos cambios SDD dedicados a cada módulo.

## Approach

1. Definir el catálogo inmutable de roles (`ROLES`) y permisos (`PERMISSIONS`) en `src/services/auth/permissions.js` con funciones puras testables (`hasPermission`, `canManageSport`).
2. Persistir los perfiles de acceso en `usuarios/{uid}` (`UserAccessService.js`) y exponer el estado reactivo global (`useUserAccess.js`).
3. Integrar `RegistroSocioService.registrarSocio()` para crear `usuarios/{uid}` con `roles: ['socio']` al darse de alta.
4. Enforzar los permisos en 3 capas: UI (mostrar/ocultar acciones y navegación), Router (`beforeEach` con `allowedRoles`/`permission`) y Servidor (`firestore.rules`).
5. Proveer una pantalla `/admin/usuarios` para que el `admin` gestione roles de otros usuarios y un instructivo/script mínimo para inicializar el primer `admin`.
