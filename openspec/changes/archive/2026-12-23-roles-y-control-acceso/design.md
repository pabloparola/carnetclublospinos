# Design: roles-y-control-acceso

## Data Model (`usuarios/{uid}`)
```json
{
  "uid": "firebase-auth-uid",
  "mail": "usuario@ejemplo.com",
  "nombre": "PABLO DOMINGO PAROLA",
  "socioId": "docIdEnSociosOpcional",
  "roles": ["socio"],
  "deportesAsignados": [],
  "activo": true,
  "createdAt": "serverTimestamp",
  "updatedAt": "serverTimestamp"
}
```

## Components & Services
- `src/services/auth/permissions.js`: constantes `ROLES`, `DEPORTES`, `PERMISSIONS` y funciones puras `hasRole`, `hasAnyRole`, `hasPermission`, `canManageSport`.
- `src/services/auth/UserAccessService.js`: lectura/creación/actualización de `usuarios/{uid}` en Firestore.
- `src/stores/user/useUserAccess.js`: store reactivo singleton compartido por router, dashboard y vistas admin.
- `src/modules/admin/views/AdminUsuarios.vue`: gestión de roles multi-rol y deportes por usuario (exclusiva de `admin`), incluyendo detección de socios existentes aún sin perfil en `usuarios`.
- `src/modules/admin/services/AdminSocioService.js` + `AdminSocios.vue`: agrega `darDeBajaSocio` (`estado: 'baja'`) para `administrativo`/`admin` y restringe `eliminarSocio` solo a `admin`.
- `firestore.rules`: helpers `userDoc()`, `hasRole(r)`, `hasAnyRole(list)` sobre `usuarios/$(request.auth.uid)`.
