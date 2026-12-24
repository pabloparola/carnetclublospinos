# Design: qr-dinamico-porteria

## Architecture Decisions
1. **Token TOTP determinístico sin dependencia de red (`carnetQr.js`):** Usa una función hash determinística rápida y síncrona (FNV-1a doble / SHA-like salada sobre `uid + slot`) para generar tokens `CLP1|<uid>|<slot>|<sig8>` de forma 100% síncrona tanto en navegador (incluso offline o en entornos sin SubtleCrypto en HTTP local) como en Vitest/jsdom, con ventana de 60 segundos y tolerancia de ±1 ventana (`MAX_SLOT_DRIFT = 1`) para absorber pequeños desfases de reloj.
2. **Privacidad y regla de foto:** En `/porteria` nunca se renderiza `socio.foto` (pendiente); solo se muestra `socio.fotoAprobada` o un placeholder con advertencia `"Sin foto aprobada"`.
3. **Integración completa con Grupos Familiares y 3 tramos de deuda:** `PorteriaService.validarSocioPorUid()` reutiliza `CuotaService.listByUid(socio.uid)` (que ya incluye cuotas familiares vía `integrantesUids`) + `evaluarEstadoDeudaSocio()`.
4. **Auditoría inmutable y backup:** `accesos_porteria` tiene `allow update, delete: if false` en `firestore.rules` y se registra en `BACKUP_COLLECTIONS` con `createOnly: true` (validado automáticamente por el test guardia).
