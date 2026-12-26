# Spec: book-encuentros-partidos

## Requirements & Scenarios

### 1. Privacidad exclusiva para socios y staff (`/book`)
- **Given:** Un usuario sin sesión intenta navegar a `/book`.
- **Then:** El router lo redirige a `/ingreso?redirect=/book`.
- **Given:** Un socio autenticado con estado `pendiente_aprobacion`, `baja` o `rechazado` (sin rol staff) accede a `/book`.
- **Then:** La vista muestra un aviso de acceso restringido a socios activos y no muestra fotos del álbum.
- **Given:** Un socio activo con código asignado (o un usuario staff) accede a `/book`.
- **Then:** Puede explorar la portada y el historial completo de encuentros.

### 2. Portada "Último por categoría" y orden cronológico descendente
- **Given:** Existen múltiples encuentros de distintas fechas en Rugby y Hockey.
- **When:** El socio abre `/book` en la vista por defecto (**Último por categoría**).
- **Then:** Muestra exactamente 1 tarjeta por cada combinación `deporte + categoria` que tenga encuentros, correspondiente al encuentro más reciente de esa categoría, ordenadas del encuentro más nuevo al más viejo.
- **When:** El socio pulsa **Ver historial** en una categoría o cambia a **Todos los encuentros**.
- **Then:** Muestra todos los encuentros filtrados ordenados estrictamente del más nuevo al más viejo (`fecha` descendente), con Lightbox al hacer clic en cualquier foto y enlace externo **Ver resto de las fotos ↗** si el encuentro lo tiene.

### 3. Publicación con tope estricto de 3 fotos y link externo validado
- **Given:** Un usuario con permiso `BOOK_MANAGE` (`admin`, `administrativo` o `manager` en su deporte asignado) crea o edita un encuentro.
- **When:** Intenta adjuntar más de 3 fotos o un archivo no imagen / > 8 MB o un enlace que no empieza con `http://` o `https://`.
- **Then:** El sistema rechaza la operación con un mensaje claro y nunca guarda más de 3 fotos por encuentro.
- **Given:** Un usuario con rol `socio` visualiza `/book`.
- **Then:** No ve botones de crear, editar ni eliminar encuentros.
