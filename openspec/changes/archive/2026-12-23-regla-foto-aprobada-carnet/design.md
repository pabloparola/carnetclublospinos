# Design: regla-foto-aprobada-carnet

- **Computed flags en `SocioDashboard.vue`:**
  - `hasApprovedPhoto`: `Boolean(socio.value?.fotoAprobada)`
  - `hasPendingPhoto`: `Boolean(socio.value?.foto && socio.value.foto !== socio.value.fotoAprobada)`
- **Storage versionado:** Helper `buildPhotoPath(uid)` que genera `` `socios/${uid}/foto-${Date.now()}.jpg` ``, usado tanto en `onPhotoChange` como en `takePhoto`, compatible con la regla existente `match /socios/{uid}/{allPaths=**}` en `storage.rules`.
- **Renderizado:** `<img>` usa exclusivamente `:src="socio.fotoAprobada"` condicionado a `v-if="hasApprovedPhoto"`. El toggle de botones se aplica cuando `hasApprovedPhoto` es `true`.
- **Compatibilidad con `AdminSocios.vue`:** `AdminSocios.vue` ya filtra `socio.foto && socio.foto !== socio.fotoAprobada`, al aprobar copia `fotoAprobada = socio.foto` y al rechazar limpia `foto = ''` sin tocar `fotoAprobada`.
