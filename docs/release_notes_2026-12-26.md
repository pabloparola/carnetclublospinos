# Release Notes 2026-12-26

## Pasarela Mercado Pago (Checkout Pro), Link Público `/pagar/:dni` y Panel Admin de Integraciones

- **Resumen de contexto:** Cierre e integración de los cambios archivados `mercadopago-checkout-link-pago` y `admin-config-integraciones` para habilitar cobros online con Mercado Pago (para socios y terceros no socios como padres/tutores) y permitir al administrador configurar y probar en vivo las credenciales de Mercado Pago y correo SMTP desde la web sin usar la terminal.
- **Cambios principales:**
  - **Backend Pagos Online (`functions/src/pagosCore.js`, `functions/index.js` -> `pagosApi`, rewrite `/api/pagos/**` en `firebase.json`):**
    - `GET /api/pagos/publico/:dni`: consulta pública con rate-limit (IP + DNI), datos mínimos sin abrir `firestore.rules` y resolución automática de Grupo Familiar.
    - `POST /api/pagos/preference`: validación FIFO consecutiva en servidor (1 o más cuotas desde la más vieja), recálculo de importes por Regla de Oro al valor lista vigente, creación de `pagos_intentos/{intentoId}` antes del redirect y `external_reference` parseable (`clp1|<socioId>|<intentoId>`).
    - `POST /api/pagos/webhook`: re-consulta directa a Mercado Pago, idempotencia atómica con `pagos_mp_procesados/{paymentId}`, imputación de cuotas (`MERCADO_PAGO`), emisión de comprobantes oficiales `REC-XXXXXX` con QR antifraude y envío automático de mail.
  - **Vista pública sin login (`/pagar` y `/pagar/:dni`, `PagoPublico.vue`, `PagoOnlineService.js`):** consulta por DNI, selector consecutivo FIFO, redirección a Checkout Pro, retorno verificando estado real desde Firestore y descarga directa de comprobantes PDF.
  - **Carnet (`/dashboard`) y Caja (`/caja`):** botones **"Pagar con Mercado Pago"**, **"Copiar link pago"** y **"WhatsApp pago"** (`SocioDashboard.vue`, `CajaDashboard.vue`), más soporte completo del método `MERCADO_PAGO` en Planilla Imputada, filtros, totales y CSV (`cuotasCalculator.js`).
  - **Panel Admin de Integraciones (`/admin/integraciones`, permiso exclusivo `INTEGRACIONES_MANAGE`, `AdminIntegraciones.vue`, `IntegracionesService.js`):** carga, enmascaramiento, activación/desactivación y prueba en vivo de `MP_ACCESS_TOKEN` (`/users/me` + `/checkout/preferences`) y Correo Saliente SMTP (`nodemailer.verify()` + envío de correo de prueba opcional), con resolución dinámica Panel Web → fallback Secret Manager en `pagosApi` y `sendMailOnCreate` sin redeploy.
  - **Seguridad y Backup:** `pagos_intentos` y `pagos_mp_procesados` en `firestore.rules` y `BACKUP_COLLECTIONS` (`createOnly: true`); `config_secretos` bloqueada al navegador (`allow read, write: if false`) y excluida explícitamente en `BACKUP_EXCLUDED_COLLECTIONS` para nunca exportar credenciales en backups.
- **Estado de verificación:** `PASS` (`npm test` 24/24 archivos / 99/99 tests, `npm run build` OK, `firebase deploy` de `firestore.rules`, `hosting` y `functions` `pagosApi` + `sendMailOnCreate` OK).

## Gestor de Fotos de la Landing (`/admin/landing`), Book de Encuentros para Socios (`/book`) y Documentación Open-Source (MIT)

- **Resumen de contexto:** Cierre e integración de los cambios archivados `landing-media-admin` y `book-encuentros-partidos`, junto con la reescritura de `README.md` como guía paso a paso para otros clubes deportivos y la incorporación de la licencia libre MIT atribuyendo la autoría a Pablo Parola — Club Los Pinos.
- **Cambios principales:**
  - **Gestor de Fotos de la Landing (`/admin/landing`, permiso exclusivo `LANDING_MEDIA_MANAGE`, `AdminLandingMedia.vue`, `LandingMediaService.js`):** permite al administrador subir, reordenar, quitar o restaurar las fotos de portada (**Hero**, 1 fija o varias rotativas cada 6s en `HeroSection.vue`) y la foto de cada disciplina (`Rugby`, `Hockey` en `SportsSection.vue`), con caché local y fallback sin parpadeo (`Landing.vue`).
  - **Book de Encuentros y Partidos (`/book`, `BookDashboard.vue`, `BookService.js`, `bookUtils.js`):** sección exclusiva para socios aprobados/activos y staff; primera pantalla mostrando el encuentro más nuevo de cada Deporte/Categoría (Propuesta A), pestaña e historial por categoría ordenados del más nuevo al más viejo, tope estricto de 3 fotos por partido, enlace externo validado ("Ver resto de las fotos"), visor Lightbox a pantalla completa y publicación (`BOOK_MANAGE`) para `admin`, `administrativo` y `manager` acotado a su deporte.
  - **Seguridad y Backup:** `firestore.rules` (`config_landing` y `book_encuentros`), `storage.rules` (`/landing/**` lectura pública / escritura `admin` y `/book/**` lectura autenticada / escritura staff-manager, validando `image/*` ≤ 8 MB) y alta de ambas colecciones en `BACKUP_COLLECTIONS` (validado por el test guardia).
  - **Documentación y Licencia (`README.md`, `LICENSE`):** guía completa de clonado, personalización, Firebase, tests y puesta en marcha desde la web para cualquier club deportivo bajo Licencia MIT (`Copyright (c) 2026 Pablo Parola — Club Los Pinos`).
- **Estado de verificación:** `PASS` (`npm test` 29/29 archivos / 111/111 tests, `npm run build` OK, `firebase deploy` de `firestore.rules`, `storage.rules` y `hosting` OK).

## Manual Funcional en Word para el Administrador del Club

- **Resumen de contexto:** Generación de documentación institucional lista para entregar al administrador y Comisión Directiva explicando todas las capacidades, pantallas, roles, reglas de negocio y rutinas operativas del sistema.
- **Cambios principales:**
  - Nuevo documento `docs/manual-administrador-club-los-pinos.docx` (7 páginas A4 con portada institucional y escudo del club) cubriendo los 15 módulos del sistema: Carnet Digital PWA con QR dinámico y modo offline, Portería, Managers/Asistencia, Caja/Tarifas/Cuotas/Grupos Familiares/Comprobantes QR, Pagos Online Mercado Pago y Link Público `/pagar/:dni`, Book privado de encuentros, Fotos de Landing, Panel de Integraciones web sin terminal, Backup/Restauración y rutina operativa recomendada.
- **Estado de verificación:** `PASS` (revisión visual completa de las 7 páginas generadas sin cortes ni desbordes).
