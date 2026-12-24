# Proposal: dashboard-tema-claro-oscuro

## Intent

Permitir que el socio pueda alternar entre **tema claro** y **tema oscuro** directamente desde el Carnet Digital (`/dashboard`, `SocioDashboard.vue`), compartiendo la misma preferencia persistida en `localStorage` (`club_los_pinos_theme`) que la Landing y el Registro para mejorar la lectura del carnet y código QR en exteriores (canchas del club) o interiores.

## Scope

### In Scope
- Integrar `useTheme()` (`src/composables/useTheme.js`) en `src/modules/carnet/views/SocioDashboard.vue`.
- Agregar un botón selector de tema (`Sun` / `Moon` con etiqueta accesible) en la cabecera superior del dashboard del socio.
- Verificar que todos los elementos del carnet (tarjetas, bordes, estado de habilitación, botones de cámara/subida de foto y contenedor del código QR) mantengan buen contraste tanto en `:root.light` como en `:root.dark` (manteniendo fondo claro en el bloque del QR para asegurar su lectura por escáner).
- Verificar compilación de producción (`npm run build`).

### Out of Scope
- Modificar la lógica de negocio del carnet, QR dinámico o subida de fotos.
- Cambiar el diseño de `/admin/*`.

## Approach

Reutilizar `useTheme()` (`src/composables/useTheme.js`) y los tokens CSS globales (`:root` / `:root.light` en `src/style.css`) agregando la barra superior de control de tema en `SocioDashboard.vue` y ajustando cualquier color hardcodeado dentro de su `<style scoped>` para garantizar contraste en modo claro y oscuro.
