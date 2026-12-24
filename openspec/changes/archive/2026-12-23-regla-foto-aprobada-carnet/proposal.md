# Proposal: regla-foto-aprobada-carnet

## Intent

Hacer cumplir estrictamente la regla de negocio del Club Los Pinos (`AGENTS.md`): **el carnet digital solo puede mostrar `fotoAprobada`**. Si un socio carga una foto por primera vez y el administrador aún no la aprobó, la foto no debe mostrarse en el carnet. Si el socio ya tenía una foto aprobada y sube una nueva, la nueva queda pendiente de aprobación administrativa y en el carnet debe seguir mostrándose la foto aprobada anterior sin sobrescribirla.

## Scope

### In Scope
- Cambiar `SocioDashboard.vue` para que el carnet renderice únicamente `socio.fotoAprobada` (nunca `socio.foto` sin aprobar).
- Guardar cada nueva carga/captura de foto en Firebase Storage con un nombre versionado (`socios/{uid}/foto-${Date.now()}.jpg`) en lugar de sobrescribir siempre `foto-perfil.jpg`, evitando que una foto nueva destruya o reemplace la URL de `fotoAprobada`.
- Mostrar un indicador visual claro cuando exista una foto pendiente de aprobación (`socio.foto && socio.foto !== socio.fotoAprobada`) tanto si el socio aún no tiene `fotoAprobada` como si ya tiene una foto aprobada anterior visible.
- Mantener el comportamiento de ocultar los botones de cambio cuando hay `fotoAprobada` y habilitarlos al hacer clic sobre la foto del carnet.
- Actualizar/agregar tests unitarios y funcionales en `tests/functional/SocioDashboard.spec.js` que prueben los 3 escenarios:
  1. Foto cargada pero NO aprobada → el carnet no muestra la imagen y muestra aviso de pendiente.
  2. Foto aprobada → el carnet muestra `fotoAprobada` y oculta botones hasta hacer clic.
  3. Cambio de foto teniendo una `fotoAprobada` previa → el carnet sigue mostrando la foto aprobada anterior mientras la nueva queda pendiente en `foto` con ruta nueva en Storage.

### Out of Scope
- Eliminación automática en Storage de archivos históricos viejos al aprobar una foto nueva (se puede abordar luego con Cloud Function o limpieza diferida).
- Cambios en el panel de aprobación `AdminSocios.vue` (que ya compara `socio.foto !== socio.fotoAprobada` y actualiza `fotoAprobada = socio.foto` al aprobar o limpia `foto` al rechazar sin tocar `fotoAprobada`).

## Approach

1. **Storage sin sobrescritura (`SocioDashboard.vue`):** Reemplazar la ruta fija `socios/${uid}/foto-perfil.jpg` en `onPhotoChange` y `takePhoto` por `socios/${uid}/foto-${Date.now()}.jpg`. Así `fotoAprobada` conserva su archivo intacto hasta que el administrador apruebe la nueva.
2. **Render estricto de `fotoAprobada` (`SocioDashboard.vue`):** Mostrar `<img v-if="socio?.fotoAprobada" :src="socio.fotoAprobada" />`. Si no existe `fotoAprobada`, mostrar placeholder (`Foto pendiente de aprobación` si `socio.foto` existe, o `Foto pendiente` si no subió ninguna). Si existe `fotoAprobada` y además `socio.foto && socio.foto !== socio.fotoAprobada`, mostrar un aviso discreto debajo indicando que hay una nueva foto pendiente de revisión mientras se sigue mostrando la anterior.
3. **Verificación real (`npm test` + `npm run build`):** Agregar los casos en `tests/functional/SocioDashboard.spec.js` y ejecutar Vitest + build + deploy.
