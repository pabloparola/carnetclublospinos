# Proposal: cierre-registro-ingreso

## Intent

Cerrar las brechas detectadas en el circuito de Registración e Ingreso (CU1, CU2, CU4 y CU5) para blindar la integridad de los datos y mejorar la experiencia del socio: impedir DNIs duplicados, evitar usuarios huérfanos en Firebase Auth, sincronizar la verificación de correo electrónico en Firestore, habilitar recuperación de contraseña y visibilizar motivos de rechazo.

## Scope

### In Scope
- **Unicidad de DNI (`dnis/{dni}`):** índice en Firestore (solo `get`, sin `list` público para proteger privacidad) validado antes de crear cuenta en `RegistroSocioService.registrarSocio()` y al dar de alta/editar/eliminar en `AdminSocioService`.
- **Rollback de Auth en registro:** si falla la persistencia en Firestore tras `createUserWithEmailAndPassword`, eliminar el usuario recién creado (`deleteUser`) para no dejar cuentas huérfanas.
- **Sincronización y UI de `mailVerificado`:** recargar estado de Auth al abrir `/dashboard`, actualizar `mailVerificado: true` en Firestore automáticamente cuando corresponda, mostrar aviso y botón *"Reenviar correo de verificación"* si falta verificar, y mostrar el estado de verificación en `/admin/socios`.
- **Recuperación de contraseña:** agregar flujo *"¿Olvidaste tu contraseña?"* (`sendPasswordResetEmail`) en `IngresoSocio.vue`.
- **Visibilidad de motivos de rechazo:** mostrar `motivoRechazo` (si `estado === 'rechazado'`) y `motivoRechazoFoto` en `SocioDashboard.vue`.
- **Tests unitarios y funcionales en Vitest** cubriendo unicidad de DNI, rollback de Auth, sincronización de `mailVerificado`, reenvío de verificación, motivos de rechazo y recuperación de contraseña.

### Out of Scope
- Cambio de flujo de login a DNI-primero sin email (Firebase Auth usa email/password como credencial primaria).
- Despliegue de Cloud Functions en plan Blaze.
