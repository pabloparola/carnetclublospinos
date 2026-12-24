# Tasks: regla-foto-aprobada-carnet

- [x] Renderizar exclusivamente `socio.fotoAprobada` en `src/modules/carnet/views/SocioDashboard.vue` y mostrar aviso de foto pendiente.
- [x] Cambiar ruta de subida en Storage a `socios/{uid}/foto-${Date.now()}.jpg` en `onPhotoChange` y `takePhoto`.
- [x] Actualizar y ampliar `tests/functional/SocioDashboard.spec.js` cubriendo los 4 escenarios (sin foto, pendiente sin aprobada, aprobada con toggle, cambio preservando anterior + ruta versionada).
- [x] Ejecutar `npm test`, `npm run build` y desplegar Hosting.
