# Tasks: cierre-registro-ingreso

- [x] Crear `src/modules/carnet/services/DniRegistryService.js` y agregar regla `match /dnis/{dni}` en `firestore.rules`.
- [x] Integrar validación de DNI único + rollback `deleteUser` en `RegistroSocioService.js` y reserva/liberación en `AdminSocioService.js`.
- [x] Sincronizar `mailVerificado`, agregar botón reenviar verificación y mostrar motivos de rechazo en `SocioDashboard.vue`, y mostrar estado de verificación en `AdminSocios.vue`.
- [x] Agregar flujo *"¿Olvidaste tu contraseña?"* en `IngresoSocio.vue`.
- [x] Crear documento inicial `dnis/22387265` para el socio existente en Firestore.
- [x] Agregar tests unitarios y funcionales en Vitest, ejecutar `npm test`, `npm run build` y desplegar `firestore:rules` + Hosting.
