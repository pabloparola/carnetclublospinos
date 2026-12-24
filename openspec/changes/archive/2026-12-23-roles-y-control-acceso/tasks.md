# Tasks: roles-y-control-acceso

- [x] Crear matriz de roles y permisos en `src/services/auth/permissions.js`.
- [x] Crear `src/services/auth/UserAccessService.js` y store reactivo `src/stores/user/useUserAccess.js`.
- [x] Crear perfil base `usuarios/{uid}` al registrar socio en `src/modules/carnet/services/RegistroSocioService.js`.
- [x] Agregar baja lógica (`darDeBajaSocio`) en `AdminSocioService.js` y control por permisos en `AdminSocios.vue`.
- [x] Crear vista `src/modules/admin/views/AdminUsuarios.vue` (`/admin/usuarios`) para gestión de roles y deportes.
- [x] Actualizar `src/router/index.js` con guardias por permiso y `SocioDashboard.vue` con aviso de acceso denegado / acceso directo a Admin.
- [x] Inicializar el documento `usuarios/{uid}` del administrador en Firestore y desplegar `firestore.rules` endurecidas.
- [x] Agregar tests unitarios (`permissions.spec.js`) y funcionales (guardias por rol + baja lógica vs borrado).
- [x] Ejecutar `npm test`, `npm run build` y desplegar Hosting + Firestore rules.
