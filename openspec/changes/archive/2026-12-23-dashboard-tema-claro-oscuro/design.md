# Design: dashboard-tema-claro-oscuro

- Reutiliza `useTheme()` (`src/composables/useTheme.js`) y las variables CSS de `src/style.css` (`:root` / `:root.light`).
- Agrega `.dashboard-topbar` con `.dashboard-theme-btn` en `src/modules/carnet/views/SocioDashboard.vue`.
- Reemplaza colores fijos claros en `.carnet-photo-placeholder`, `.carnet-photo-button`, `.carnet-photo-button.secondary` y `.carnet-photo-message` por tokens semánticos.
