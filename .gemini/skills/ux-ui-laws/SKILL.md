---
name: ux-ui-laws
description: >
  Aplica leyes clasicas de UX/UI (Fitts, Hick, Miller, feedback, affordance, prevencion de errores,
  Jakob, aesthetic-usability) a cambios SDD que tocan UI en carnetClubLosPinos (Vue 3, Tailwind CSS v4,
  reka-ui/radix-vue, PWA movil: carnet QR, registro/ingreso por DNI, asistencia de managers, gestion).
  Usar en propose/spec/design/apply/verify cuando haya pantallas, vistas, formularios, modales o mensajes.
  No aplica a cambios solo servicios Firebase/reglas/scripts sin UI.
license: MIT
metadata:
  author: p_par
  version: "1.0"
---

# UX/UI Laws (SDD — carnetClubLosPinos)

Checklist accionable para UI en este stack: **Vue 3 + Tailwind CSS v4 + `reka-ui` / `radix-vue` + PWA móvil**.

Leer esta skill al inicio de `propose`/`spec`/`design`/`apply`/`verify` si el change toca UI.

## When N/A

Omitir (no bloquear) si el change es **solo**:
- Servicios Firestore/Auth/Storage, modelos JS puros, scripts (`seed.js`, `generate-pwa-icons.js`) o reglas sin pantalla.
- Tests unitarios sin superficie de usuario.
- Docs/infra sin UI.

Si hay **cualquier** vista `.vue`, formulario, modal, card de carnet, lista de asistencia o mensaje visible: aplicar.

## Checklist de leyes (compacto)

### Fitts — targets y spacing (Mobile & Tablet-first + Desktop responsive)
- **Prioridad de dispositivo**: diseñar **mobile y tablet primero** (uso en cancha, portería y socios desde el celular), asegurando que en **PC/escritorio también se vea bien** (contenedores con `max-w-*` centrados, grillas adaptativas `md:`/`lg:` sin estirar formularios ni el carnet a todo el ancho).
- Controles primarios (Ingresar, Registrar, Guardar asistencia, Pagar): área táctil generosa (`min-h-11` / `44x44px` mínimo en móvil/tablet); no apilar botones críticos pegados.
- Separar acciones destructivas o secundarias (Cerrar sesión, Cancelar, Rechazar foto) de las primarias.
- En listas de asistencia de managers (cancha/celular/tablet): checkboxes/toggles con hit-area amplia por fila.

### Hick — elecciones y disclosure
- No volcar todas las opciones de golpe; progressive disclosure (pasos por DNI → login/registro, secciones colapsables).
- Defaults sensatos (ej. fecha actual en asistencia, deporte/categoría del manager).
- Evitar combos/filtros simultáneos innecesarios cuando un flujo guiado decide el camino.

### Miller — chunking y flujos
- Agrupar campos por tarea (identidad/DNI, datos deportivos, contacto, credenciales), no una lista plana larga.
- Flujos multi-paso: 1 objetivo por paso; no mezclar carga de datos + aprobación + side-effects sin confirmación.
- Listas/cuadros (asistencia alfabética con fotos, cuotas): chunk visual claro con jerarquía legible.

### Feedback / visibility of system status
- Toda acción async (Auth, Firestore, subida a Storage): loading / disabled / mensaje de éxito o error.
- Estados vacíos, bloqueados (ej. socio sin `Codigo` asignado o sin `FotoAprobada`, cuota vencida/moroso) y offline visibles con claridad (no silencio).
- Usar banners/alerts/inline feedback consistentes con los componentes de `src/components/ui/` y `src/modules/`.

### Affordance y consistencia visual
- Reutilizar componentes base de `src/components/ui/` y patrones de `src/modules/carnet/` y `src/modules/landing/`.
- Botones primarios vs secundarios según el sistema de diseño local (no inventar estilos paralelos).
- Campos solo lectura (ej. `Codigo` asignado por admin, categoría calculada por nacimiento) vs editables claramente distinguibles.

### Error prevention + recovery
- **Bloquear** avance inválido (ej. nombre < 10 caracteres, DNI inválido, asistencia > 15 días atrás, password no coincidente) con mensaje claro; **evitar silent-clamp** como UX primaria.
- Límites y requisitos (mínimo de caracteres, formato de foto, ventana de 15 días): mostrar hint o label cerca del control.
- Recuperación: permitir corregir sin perder lo ya cargado en el formulario; volver/cancelar coherente.
- Validar antes de persistir en Firestore/Storage; mensajes accionables (qué corregir), no solo "Error".

### Jakob / consistency
- Mantener flujos familiares de PWA móvil y las convenciones del club (`Socio`, `Codigo`, `FotoAprobada`, `Asistencia`, `Cuotas`).
- Misma terminología en toda la app (Rugby/Hockey, categorías oficiales, Activo/Adherente).
- No introducir un tercer patrón visual si ya hay uno consolidado en los módulos existentes.

### Aesthetic-usability
- Claridad y legibilidad en exteriores (cancha/portería, alto contraste en el carnet y QR dinámico).
- En app branded del club: **no** usar gradientes violetas/glow genéricos ni pills decorativas innecesarias.
- Respetar tokens, colores institucionales, tipografía (`Geist`) y layout de Tailwind v4 configurados en el proyecto.

## Por fase SDD

### Propose
- **MUST**: Declarar si hay UI y cuáles vistas/flujos toca (`carnet`, `landing`, `manager`, `admin`).
- **MUST**: Si hay límites o bloqueos visibles (ej. `Codigo` pendiente, `FotoAprobada` faltante, deuda), definir bloqueo + mensaje.
- **SHOULD**: Nombrar componentes/vistas hermanas a reutilizar.
- **SHOULD**: Listar mensajes clave al usuario (confirmación, error, estado offline/bloqueado).

### Spec
- **MUST**: Escenarios Given/When/Then para estados UI (editable, bloqueado, fuera de rango/regla, loading, vacío, offline).
- **MUST**: RFC 2119 en requisitos de bloqueo, labels de límites y feedback.
- **SHOULD**: Escenario de recovery (corregir y continuar) y de cancelación.
- **SHOULD**: N/A explícito para superficies que no cambian.

### Design
- **MUST**: Layout/flujo (pasos, secciones, controles) alineado a `src/components/ui/` y vistas existentes.
- **MUST**: Decidir feedback (inline vs banner/toast) según el módulo.
- **SHOULD**: Documentar trade-offs si se desvía del patrón existente.
- **SHOULD**: Notar anti-patrones evitados (silent-clamp, overload de opciones, hit-areas chicas en móvil).

### Apply
- **MUST**: Implementar bloqueo + mensajes claros; no silent-clamp como camino feliz.
- **MUST**: Reusar componentes/patrones existentes; no inventar estilos paralelos.
- **SHOULD**: Disabled/loading en acciones async; hints de reglas/límites visibles.
- **SHOULD**: Mantener foco, tab order y accesibilidad (`reka-ui` / `radix-vue`) tras validación.

### Verify
- **MUST**: Contrastar escenarios UI del spec (editable, bloqueo, límites, feedback, responsive móvil).
- **MUST**: Marcar gap si hay silent-clamp, falta de label de límites o hit-area insuficiente en móvil.
- **SHOULD**: Smoke manual en `npm run dev` (y viewport móvil) de la vista/flujo modificado.
- **SHOULD**: Confirmar consistencia visual con el resto de la app.

## Quick gate (antes de cerrar fase)

```
UI change?
[ ] Targets táctiles y spacing OK en móvil (Fitts)
[ ] Opciones no abruman (Hick)
[ ] Pasos/grupos claros (Miller)
[ ] Status/loading/offline visible (feedback)
[ ] UI consistente con módulos existentes (Jakob/affordance)
[ ] Block + labels de límites (error prevention)
[ ] Alto contraste y sin decoración AI genérica (aesthetic)
```

## Stack notes

| Stack | Preferir |
|-------|----------|
| Vue 3 + Tailwind v4 | Componentes en `src/components/ui/`, clases utilitarias del tema, mobile-first |
| `reka-ui` / `radix-vue` | Primitivas accesibles para diálogos, selects, tabs y feedback |
| PWA / Carnet | Alto contraste para lectura QR, estados offline claros, hit-areas >= 44px |
