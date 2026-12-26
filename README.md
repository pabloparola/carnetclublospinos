# Sistema de Carnet Digital y Gestión Integral para Clubes Deportivos

Aplicación web progresiva (**PWA**) de código abierto para gestionar socios, carnetización digital segura con **QR dinámico anti-captura**, control de acceso en portería, asistencia deportiva por categorías, **book privado de fotos de encuentros y partidos**, fotos editables de la portada/deportes, grupos familiares, tesorería/cuotas, comprobantes antifraude y pagos online con **Mercado Pago**.

> **Autoría y origen:** Desarrollado originalmente por **Pablo Parola** del **Club Los Pinos** y liberado bajo licencia libre **MIT** ([LICENSE](./LICENSE)) para que cualquier club deportivo pueda adoptarlo, adaptarlo y desplegarlo gratuitamente conservando la atribución original.

---

## Qué incluye el sistema

| Módulo | Ruta | Qué resuelve | Roles habilitados |
|---|---|---|---|
| **Landing e Ingreso** | `/`, `/registro`, `/ingreso` | Portada pública con fotos editables, auto-registro con validación única por DNI, correo verificado y recuperación de contraseña. | Público |
| **Carnet Digital PWA** | `/dashboard` | Carnet con **QR dinámico rotativo cada 60s** (con soporte offline), foto aprobada únicamente por administración, tema claro/oscuro, estado de deuda y acceso a pago online. | `socio` (y staff) |
| **Book de Encuentros** | `/book` | Álbum privado de partidos y encuentros (hasta 3 fotos por partido + link al álbum externo), portada con lo más nuevo de cada deporte/categoría, historial cronológico descendente y visor Lightbox. | Socios activos (lectura) • `manager`, `administrativo`, `admin` (publicación) |
| **Pago Online Público** | `/pagar`, `/pagar/:dni` | Link permanente por DNI sin login (ideal para enviar por WhatsApp a padres/tutores de menores) con **Mercado Pago Checkout Pro**, orden FIFO, soporte de Grupo Familiar y descarga de comprobante PDF. | Público |
| **Portería** | `/porteria` | Escáner QR por cámara (`jsqr`) y búsqueda manual por DNI/N°, foto aprobada únicamente, semáforo de 4 estados (`HABILITADO`, `AVISO_VENCIDA`, `EN_MORA`, `DENEGADO` / `QR VENCIDO`) y bitácora inmutable de ingresos del día. | `portero`, `manager`, `cajero`, `administrativo`, `admin` |
| **Managers / Deportes** | `/manager` | Categorización automática por edad (con reclasificación manual por equipo) y toma rápida de asistencia con foto (editable hasta 15 días atrás). | `manager`, `admin` |
| **Caja, Tarifas y Cuotas** | `/caja` | Cuenta corriente con Regla de Oro (actualización al valor vigente), cobro estricto FIFO, plan de pago por socio, facturación masiva mensual, ajustes por excepción, anulaciones auditadas, Planilla Imputada con exportación CSV y links de pago por WhatsApp. | `cajero`, `admin` |
| **Verificador de Recibos** | `/verificar`, `/verificar/:codigo` | Escáner QR antifraude para validar recibos oficiales `REC-XXXXXX` / `CLP-YYYY-...` y detectar comprobantes anulados o falsos. | `cajero`, `admin` |
| **Gestión de Socios** | `/admin/socios` | Aprobación de altas, asignación correlativa de N° de socio, aprobación/rechazo de fotos, alta directa y baja lógica/definitiva. | `manager` (solo altas), `administrativo`, `admin` |
| **Grupos Familiares** | `/admin/grupos-familiares` | Armado exclusivo de grupos (titular + asociados), facturación unificada en el titular y reflejo de deuda en el carnet de cada integrante. | `cajero`, `administrativo`, `admin` |
| **Usuarios y Roles (RBAC)** | `/admin/usuarios` | Asignación multi-rol y deportes permitidos por manager. | `admin` |
| **Plantillas de Correo** | `/admin/templates-mail` | Edición de asuntos y cuerpos de mails automáticos desde la web. | `administrativo`, `admin` |
| **Integraciones (Web)** | `/admin/integraciones` | Carga, enmascaramiento y **prueba en vivo** de `MP_ACCESS_TOKEN` (Mercado Pago) y correo saliente **Gmail SMTP** sin entrar a la terminal ni redesplegar. | `admin` |
| **Fotos de la Landing** | `/admin/landing` | Carga, reordenamiento y restauración de fotos del **Hero** (1 fija o varias rotativas) y de cada **deporte** en la portada pública sin editar código. | `admin` |
| **Backup y Restauración** | `/admin/backup` | Exportación JSON lossless de Firestore y restauración merge no destructiva por lotes (excluye automáticamente secretos). | `admin` |

### Stack tecnológico
- **Frontend:** Vue 3 + Vite 7 + Tailwind CSS v4 + `vite-plugin-pwa` + `qrcode.vue` + `jsqr` + `jspdf`.
- **Backend:** Firebase Auth, Cloud Firestore, Firebase Storage, Firebase Hosting y Cloud Functions Gen2 (Node.js 22).
- **Tests:** Vitest + `@vue/test-utils` (`jsdom`) con suite unitaria, funcional, RBAC y guardia automática de backup vs `firestore.rules`.

---

## Cómo implementarlo en tu club (paso a paso)

### Requisitos previos
- **Node.js 20 o superior** (recomendado Node 22 para coincidir con Cloud Functions).
- Cuenta de Google para crear un proyecto en [Firebase Console](https://console.firebase.google.com).
- CLI de Firebase instalada globalmente:
  ```bash
  npm install -g firebase-tools
  firebase login
  ```
- *(Opcional para Mercado Pago y envío automático de mails)* Plan **Blaze** en Firebase (pago por uso con cuota gratuita generosa; un club chico/mediano suele quedar en $0 o pocos dólares mensuales).

---

### Paso 1 — Clonar el repositorio e instalar dependencias

```bash
git clone https://github.com/pabloparola/carnetclublospinos.git mi-club-carnet
cd mi-club-carnet

# Dependencias del frontend
npm install

# Dependencias de Cloud Functions (si vas a usar Mercado Pago y mails automáticos)
cd functions
npm install
cd ..
```

---

### Paso 2 — Crear y conectar tu proyecto de Firebase

1. Entrá a [Firebase Console](https://console.firebase.google.com) y creá un proyecto nuevo (por ejemplo `carnet-mi-club`).
2. Habilitá estos servicios desde el menú lateral:
   - **Authentication** → Método de acceso: **Correo electrónico / contraseña**.
   - **Firestore Database** → Crear base de datos en modo producción.
   - **Storage** → Crear bucket por defecto.
   - **Hosting** → Activar Firebase Hosting.
   - *(Para Mercado Pago y mails automáticos)* Activá el plan **Blaze** y **Functions**.
3. En **Configuración del proyecto → Tus apps → Agregar app Web (`</>`)**, copiá el objeto `firebaseConfig`.
4. Creá `.env.local` en la raíz a partir de `.env.example` y pegá tus credenciales:
   ```bash
   cp .env.example .env.local
   ```
   Variables en `.env.local`:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
5. Actualizá `.firebaserc` con el ID de tu proyecto Firebase:
   ```json
   {
     "projects": {
       "default": "carnet-mi-club"
     }
   }
   ```

---

### Paso 3 — Personalizar marca, deportes y tarifas de tu club

Antes de desplegar, revisá esta tabla de archivos clave para adaptar el sistema a la identidad y reglas de tu club:

| Qué personalizar | Archivo(s) | Qué cambiar |
|---|---|---|
| **Logo e íconos PWA** | `public/images/logo-los-pinos.png`, `vite.config.js` | Reemplazá el escudo/logo, cambiá `name`, `short_name` y `description` en `vite.config.js` y ejecutá `npm run generate-pwa-icons`. |
| **Nombre del club y textos** | `src/modules/landing/`, `src/modules/carnet/views/SocioDashboard.vue`, `src/modules/caja/utils/comprobantePdf.js` | Reemplazá "Club Los Pinos" y textos de bienvenida/comprobantes por los de tu institución. *(Las fotos de Hero y Deportes luego las cambiás desde `/admin/landing` sin tocar código).* |
| **Dominio público (Hosting)** | `functions/index.js` (`PUBLIC_ORIGIN`) y `src/modules/caja/utils/comprobanteUtils.js` (`DEFAULT_PUBLIC_ORIGIN`) | Cambiá `https://carnet-club-los-pinos.web.app` por `https://<tu-proyecto>.web.app` (o tu dominio propio). |
| **Clave de firma del QR dinámico** | `src/modules/carnet/utils/carnetQr.js` (`CARNET_QR_SALT`) | Cambiá el valor de `CARNET_QR_SALT` por una cadena única propia de tu club. |
| **Actividades y deportes** | `src/modules/carnet/constants/actividades.js`, `src/services/auth/permissions.js` (`DEPORTES`) | Ajustá los deportes/actividades (por defecto Rugby, Hockey, Activo, Adherente y Colaborador exento). |
| **Categorías por edad** | `src/modules/manager/utils/categorizacion.js` | Adaptá las divisiones etarias según el reglamento de tus deportes. |
| **Tarifas iniciales** | `src/modules/caja/utils/cuotasCalculator.js` (`DEFAULT_TARIFAS_2026`) y `functions/src/pagosCore.js` (`DEFAULT_TARIFAS_BASE`) | Ajustá los valores base y adicionales (luego también se editan en vivo desde `/caja`). |

---

### Paso 4 — Probar localmente y verificar tests

```bash
# Correr toda la suite de tests (unitarios, funcionales, RBAC y guardia de backup)
npm test

# Levantar entorno de desarrollo local
npm run dev
```

---

### Paso 5 — Desplegar en Firebase

Compilá el frontend y desplegá reglas, funciones y hosting.

> **Nota para Windows PowerShell:** ejecutá cada target de `firebase deploy` en comandos separados para evitar que PowerShell interprete la coma como arreglo.

```bash
# 1. Build de producción (PWA)
npm run build

# 2. Reglas de seguridad Firestore y Storage
firebase deploy --only firestore:rules
firebase deploy --only storage

# 3. Cloud Functions (pagosApi para Mercado Pago/Link público + sendMailOnCreate para mails)
# Nota: la primera vez definí los 3 secretos base (pueden reemplazarse luego desde /admin/integraciones)
firebase functions:secrets:set GMAIL_USER
firebase functions:secrets:set GMAIL_APP_PASSWORD
firebase functions:secrets:set MP_ACCESS_TOKEN
firebase deploy --only functions

# 4. Firebase Hosting
firebase deploy --only hosting
```

---

### Paso 6 — Alta del primer Administrador y configuración desde la web

1. **Creá tu cuenta inicial** ingresando a `https://<tu-proyecto>.web.app/registro` (o creando el usuario en Firebase Authentication).
2. **Asignale rol `admin` una única vez** desde Firebase Console → **Firestore Database** → colección `usuarios` → documento con ID igual al `UID` de tu usuario:
   ```json
   {
     "uid": "<TU_UID>",
     "mail": "admin@tuclub.com",
     "nombre": "Nombre Administrador",
     "roles": ["socio", "admin"],
     "deportesAsignados": [],
     "activo": true
   }
   ```
3. **A partir de aquí no necesitás volver a la terminal:**
   - Entrá a **`/admin/usuarios`** para asignar roles (`administrativo`, `cajero`, `manager`, `portero`) al resto del equipo.
   - Entrá a **`/admin/integraciones`** para cargar, cambiar o **probar en vivo** el `MP_ACCESS_TOKEN` de Mercado Pago (Checkout Pro) y la cuenta de correo saliente **Gmail SMTP / App Password**.
   - Entrá a **`/admin/landing`** para subir las fotos de portada (**Hero**, 1 fija o varias rotativas) y la foto destacada de cada deporte en la página de inicio.
   - Entrá a **`/book`** (como `admin`, `administrativo` o `manager`) para publicar encuentros/partidos con hasta 3 fotos y enlace al álbum completo.
   - Entrá a **`/caja`** → pestaña **Tarifas** para cargar y ajustar los importes vigentes del club.
   - Entrá a **`/admin/templates-mail`** para personalizar los correos de bienvenida y comprobantes.
   - Entrá a **`/admin/backup`** periódicamente para descargar respaldos JSON de toda la base de datos.

---

## Checklist de puesta en marcha para un nuevo club

- [ ] Proyecto Firebase creado con Auth (Email/Password), Firestore, Storage y Hosting activos.
- [ ] `.env.local` y `.firebaserc` configurados con los datos del nuevo proyecto.
- [ ] Logo, `vite.config.js`, `PUBLIC_ORIGIN` y `CARNET_QR_SALT` personalizados para tu club.
- [ ] `npm test` y `npm run build` ejecutados sin errores.
- [ ] `firestore:rules`, `storage`, `functions` y `hosting` desplegados en tu proyecto.
- [ ] Primer usuario promovido a `admin` en `usuarios/{uid}`.
- [ ] Credenciales de Mercado Pago y Gmail verificadas con el botón **Probar conexión** en `/admin/integraciones`.
- [ ] Fotos de portada (Hero) y deportes personalizadas en `/admin/landing`.
- [ ] Tarifas iniciales cargadas en `/caja` y prueba completa de alta → aprobación → carnet → portería → book → cobro realizada.

---

## Seguridad y respaldo de datos

- **Reglas de Firestore y Storage (`firestore.rules`, `storage.rules`):** control granular por rol RBAC; las fotos del Book (`/book/**`) y de socios (`/socios/**`) solo son accesibles para usuarios autenticados; las colecciones de auditoría (`anulaciones_cuotas`, `ajustes_cuotas`, `facturaciones_mensuales`, `accesos_porteria`, `pagos_mp_procesados`) son inmutables (`allow update, delete: if false`).
- **Credenciales protegidas (`config_secretos`):** bloqueadas al navegador (`allow read, write: if false`), accesibles solo desde Cloud Functions (Admin SDK) y excluidas explícitamente de `/admin/backup` para evitar exportar tokens en texto plano.
- **Guardia automática de backup:** `tests/unit/backupSerializer.spec.js` verifica en cada corrida de `npm test` que toda colección declarada en `firestore.rules` esté contemplada en el backup (o explícitamente excluida).

---

## Licencia y Autoría

Este proyecto fue diseñado y desarrollado por **Pablo Parola — Club Los Pinos** y se distribuye bajo la **Licencia MIT** ([ver archivo LICENSE](./LICENSE)).

Podés usar, copiar, modificar y desplegar libremente este sistema en tu club deportivo —incluso adaptándolo a otros deportes o reglamentos— con la única condición de **mantener el aviso de derechos de autor y la mención de autoría original**:

> *Sistema basado en el desarrollo original de **Pablo Parola — Club Los Pinos** (Licencia MIT).*
