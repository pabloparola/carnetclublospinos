# Spec: dashboard-tema-claro-oscuro

## Requirements & Scenarios
1. **Alternar tema desde `/dashboard`:**
   - Given: El socio está en `/dashboard`.
   - When: Hace clic en el botón `Tema claro` / `Tema oscuro`.
   - Then: Cambia el tema global vía `useTheme().toggleTheme()` y se persiste en `localStorage`.
2. **Contraste en modo claro y oscuro:**
   - When: Se activa `:root.light`.
   - Then: El carnet, botones de foto (principal y secundario), placeholder, mensajes y bordes mantienen contraste legible usando tokens CSS (`--foreground`, `--muted-foreground`, `--border`, `--primary`, `--primary-foreground`).
