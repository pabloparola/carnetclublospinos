# Vue 3 + Vite

## Conexión a Firestore (Firebase)

**Dónde obtener los datos de conexión**

1. Entra en [Firebase Console](https://console.firebase.google.com).
2. Selecciona tu proyecto (o crea uno nuevo).
3. Abre **Configuración del proyecto** (ícono de engranaje).
4. En la sección **"Tus apps"**, elige tu app web o pulsa **"Agregar app"** → **Web** (`</>`).
5. En el snippet de configuración, elige **"Config"** y copia el objeto `firebaseConfig` (apiKey, authDomain, projectId, etc.).

**Dónde poner los datos en el proyecto**

1. Copia el archivo `.env.example` a `.env.local` (en la raíz del proyecto).
2. Rellena cada variable con el valor correspondiente del `firebaseConfig`:
  - `VITE_FIREBASE_API_KEY` → `apiKey`
  - `VITE_FIREBASE_AUTH_DOMAIN` → `authDomain`
  - `VITE_FIREBASE_PROJECT_ID` → `projectId`
  - `VITE_FIREBASE_STORAGE_BUCKET` → `storageBucket`
  - `VITE_FIREBASE_MESSAGING_SENDER_ID` → `messagingSenderId`
  - `VITE_FIREBASE_APP_ID` → `appId`
3. La app usa esas variables en `src/firebase.js` para conectar; desde cualquier componente importa `db`:
  `import { db } from '@/firebase'` y usa la API de Firestore.

---

Este documento proporciona las especificaciones técnicas y funcionales para el desarrollo de la aplicación de Carnet Digital del club, diseñada para ser una PWA (Progressive Web App) integrada con Firebase.
Proyecto: Sistema de Gestión y Carnetización Digital

1. Stack Tecnológico Sugerido

Frontend: Vue.js (Elegido por compatibilidad con PWAs y facilidad de integración con Firebase) [Conversación previa].
Backend as a Service: Firebase (Firestore Database, Firebase Auth, Firebase Storage).
Formato: PWA (Debe permitir instalación en móviles y acceso offline básico para mostrar el carnet).
2. Modelo de Datos (Firestore)
Basado en las Clases Propuestas, el esquema debe seguir esta estructura:
Colección: socios
ID: Clave primaria.
Codigo: Único. Es el disparador que habilita al socio; si no existe, no puede ingresar ni realizar actividades.
Nombre: Mínimo 10 caracteres (Obligatorio).
Dni: Obligatorio.
Nacimiento: Fecha (Obligatorio para categorización).
Mail: Obligatorio (Requiere verificación).
Foto: URL de imagen subida. Requiere aprobación administrativa.
FotoAprobada: URL de la imagen que efectivamente se muestra en el carnet.
ActividadID: Vinculación con Hockey, Rugby, Activo o Adherente.
Password: Obligatorio con doble verificación.
Colección: asistencia
deporte: Rugby / Hockey.
categoria: Dinámica según deporte.
fecha: Fecha del registro (permite edición hasta 15 días atrás).
presente: Booleano.
usuario_manager_id: ID del responsable de la toma.
3. Lógica de Negocio y Categorización
Reglas de Categoría por Edad:
Rugby:
Infantiles: Escuelita hasta M14 (según año de cumplimiento de edad).
Juveniles: M15 hasta M19.
Plantel Superior: Desde 20 años.
Veteranos: Desde 35 años (asignados por manager).
Hockey:
Décima a Octava: Infantiles (ej. Décima: nacidas en 2018-2019).
Séptima a Quinta: Cadetes.
Mayores y Cuarta: Mayores.
Esquema de Cuotas (Enero 2026):
Actualización: Las cuotas adeudadas se actualizan automáticamente al valor de la fecha de pago.
Métodos:
Efectivo/Transferencia: 10 cuotas (Febrero a Noviembre).
Tarjeta de Crédito: 12 cuotas con 10% de descuento.
Precios Base (Ejemplos):
Adherentes: $21.000 (Efectivo) / $16.000 (Tarjeta).
Hockey Cadetes: $22.500 base + $13.500 adicional = $36.000 (Plan 10 cuotas).
4. Funcionalidades del Carnet Digital
Seguridad: Implementación de QR Dinámico para evitar plagio o intercambio de carnets.
Validación: El QR debe cambiar de estado según la morosidad del socio; el acceso en portería depende de estar "al día" con la cuota.
Visualización: Debe mostrar la FotoAprobada. Si no existe, no se visualiza carnet.
5. Módulos de la Aplicación
App de Socio (PWA): Registro mediante DNI, edición de perfil, consulta de estado de deuda y pago electrónico.
Módulo de Manager Deportivo: Toma de lista por categoría (filtro por deporte y fecha). Muestra cuadro con fotos y check de presencia.
Módulo de Gestión (Web): Administración central de socios, aprobación de fotos y gestión de cobros por parte del cajero.
6. Requisitos de Registro
Si el DNI no existe en el sistema, se permite el registro.
Si el DNI existe, se solicita password para ingresar al perfil.
La verificación de Email es obligatoria tras la creación del usuario.

Para construir la aplicación de carnet digital utilizando **Vue.js**, te sugiero una arquitectura **modular y basada en servicios**, optimizada para funcionar como una **PWA (Progressive Web App)** y sincronizada con **Firebase**.

Dada la complejidad del sistema (que incluye registro de socios, validación de fotos, cobro de cuotas y toma de asistencia), esta es la estructura recomendada:

**1. Arquitectura de Carpetas por Funcionalidad (Feature-based)**

En lugar de agrupar solo por tipo de archivo, agrupa por los módulos definidos en los requisitos:

- **Module-Socio:** Gestión del perfil, carga de foto y visualización del carnet con QR dinámico.
- **Module-Manager:** Interfaz para la toma de lista por deporte y categoría.
- **Module-Admin/Gestion:** Panel para la aprobación de fotos y administración de cuotas.

**2. Capa de Servicios (Firebase Integration)**

No mezcles la lógica de Firebase dentro de tus componentes. Crea una capa de **Servicios** que maneje:

- **Auth Service:** Registro con DNI y validación de correo.
- **Firestore Service:** Para las colecciones de `SOCIOS`, `CUOTAS` y `ASISTENCIA`. Es vital usar *listeners* en tiempo real para que el carnet refleje el estado de pago de la cuota al instante.
- **Storage Service:** Específico para la subida de la `Foto` y la gestión de la `FotoAprobada` tras la validación del administrador.

**3. Gestión de Estado (Pinia / Vuex)**

Utiliza un almacén de estado global para centralizar la información que cruza toda la app:

- **User Store:** Almacena los datos del socio logueado y su `ActividadID` (Rugby, Hockey, etc.).
- **UI Store:** Maneja el estado del carnet (si debe mostrarse o no según la existencia de la `FotoAprobada`).
- **Asistencia Store:** Para que el manager pueda filtrar rápidamente por **Deporte** y **Categoría** (ej. M10 o Séptima) antes de cargar los presentes.

**4. Componentes Reutilizables Clave**

- **Componente Carnet:** Debe ser un componente aislado que reciba la `FotoAprobada` y genere el **QR dinámico**. Este componente debe estar optimizado para el acceso *offline* de la PWA.
- **Componente ListaAsistencia:** Un cuadro por jugador con foto y checkbox de presente, ordenado alfabéticamente como pide el requisito del manager.

**5. Lógica de Categorización Centralizada**

Te conviene crear una **utilidad (Utility Class/Composable)** que contenga las reglas de negocio para clasificar a los socios según su nacimiento:

- **Rugby:** Lógica para separar Infantiles (hasta M14), Juveniles y Plantel Superior.
- **Hockey:** Lógica para divisiones cada 2 años (Décima a Mayores).

**6. Configuración PWA (Vite PWA Plugin)**

Es fundamental para cumplir con el requisito de que el carnet sea accesible "con o sin conexión a internet". Debes configurar el *Service Worker* para cachear:

1. La última versión del **QR dinámico**.
2. La `FotoAprobada` del socio.
3. Los datos básicos del perfil para que la identificación funcione en áreas con mala señal (como campos de juego).

Esta arquitectura te permitirá escalar fácilmente desde la app básica del socio hasta el complejo sistema de gestión de cuotas y cobros que requiere el club

