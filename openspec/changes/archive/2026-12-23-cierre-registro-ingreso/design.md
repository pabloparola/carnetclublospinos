# Design: cierre-registro-ingreso

- **`src/modules/carnet/services/DniRegistryService.js`:**
  - `normalizeDni(dni)`: elimina puntos, guiones y espacios, dejando solo dígitos.
  - `exists(dni)`: `getDoc(doc(db, 'dnis', clean))` (permitido vía `allow get: if true` en `firestore.rules`, sin exponer `list` ni datos personales).
  - `reserve(dni, { socioId, uid })`: `setDoc(doc(db, 'dnis', clean), { socioId, uid, createdAt: serverTimestamp() })`.
  - `release(dni)`: `deleteDoc(doc(db, 'dnis', clean))` al eliminar definitivamente un socio o cambiarle el DNI desde admin.
- **`RegistroSocioService.js`:** normaliza DNI, valida `DniRegistryService.exists(dni)` antes de llamar a Auth, envuelve `SocioService.create` en `try/catch` con `deleteUser(user)` ante error, y reserva `dnis/{dni}` al finalizar.
- **`SocioDashboard.vue`:** ejecuta `currentUser.reload()` best-effort, sincroniza `mailVerificado` cuando `emailVerified && !socio.mailVerificado`, agrega banner de verificación + `resendVerificationEmail()` y muestra `motivoRechazo` / `motivoRechazoFoto`.
- **`IngresoSocio.vue`:** agrega `onResetPassword()` con `sendPasswordResetEmail`.
- **`AdminSocios.vue`:** agrega pill de estado `Mail verificado` / `Mail sin verificar` en cada tarjeta y actualiza/libera `dnis/{dni}` en `AdminSocioService`.
