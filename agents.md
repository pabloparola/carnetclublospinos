# Contexto del Proyecto: Carnet Digital y Gestión de Clubes (2026)

## 1. Perfil del Proyecto

Desarrollar un sistema integral de gestión para clubes deportivos que incluye una App PWA para Socios, un Módulo de Gestión Web y un Módulo para Managers Deportivos. El núcleo es la carnetización digital segura mediante QR dinámico y la automatización de cuotas.

## 2. Stack Tecnológico (Obligatorio)

- **Backend**: Firebase (BaaS)  
- **Base de Datos**: Firestore (NoSQL).  
- **Autenticación**: Firebase Auth (DNI como identificador, validación de Email obligatoria).  
- **Almacenamiento**: Firebase Storage (Fotos de socios).  
- **Frontend**: Vue.js (recomendado para PWA) o .NET Blazor.  
- **Arquitectura**: Progressive Web App (PWA) con soporte offline para visualización de carnet.

## 3. Modelo de Datos (Clases Principales)

### Clase Socio

Campos:  
ID (PK), Codigo (UK - Mandatorio para ingreso/actividad), Nombre (min. 10 caracteres), Dni, Nacimiento, Mail, MailVerificado, Foto, FotoAprobada, Telefono, ActividadID (Hockey, Rugby, Activo, Adherente), Password (doble verificación).

**Política de Código de Socio**: El código de socio es asignado exclusivamente por un usuario administrativo. Hasta que el socio no haya sido revisado y aprobado por dicho usuario, el campo `Codigo` debe permanecer vacío y el socio no podrá utilizar el carnet para ingreso/actividad.

**Regla de Foto**: El carnet solo muestra FotoAprobada. Cada cambio de foto requiere aprobación manual de un usuario.

### Clase Asistencia (Manager)

Campos:  
ID, socio_id, usuario_manager_id, deporte (Rugby/Hockey), categoria, fecha, presente (Booleano).

**Restricción**: Solo se permite cargar o modificar asistencia hasta 15 días atrás.

## 4. Lógica de Negocio: Categorización Deportiva

El sistema debe calcular la categoría automáticamente según el año de nacimiento.

### Rugby

- Infantiles: Escuelita hasta M14 (M8: cumplen 8 años en el año en curso).  
- Juveniles: M15 a M19 (M19 puede ser reclasificado a Plantel Superior).  
- Plantel Superior: Desde los 20 años.  
- Veteranos: Desde los 35 años (asignados manualmente por el manager).

### Hockey (Divisiones cada 2 años)

- Décima: 2018-2019.  
- Novena: 2016-2017.  
- Octava: 2014-2015.  
- Séptima a Quinta: Cadetes (2008-2013).  
- Mayores: 2007 o anteriores.  
- Cuarta: 1990 o anteriores.

## 5. Esquema de Cuotas (Enero 2026)

**Regla de Oro**: Las cuotas adeudadas de años anteriores se actualizan automáticamente al valor de la fecha de pago.

### Métodos de Pago

- **Efectivo/Transferencia**: 10 cuotas (Febrero a Noviembre).  
- **Tarjeta de Crédito**: 12 cuotas con 10% de descuento.

### Ejemplos de Precios (Efectivo - 10 cuotas)

- **Adherente**: $21.000  
- **Infantil (Rugby)**: $15.000  
- **Infantil (Hockey)**: $13.000 + $7.500 (adicional) = $20.500  
- **Cadete (Hockey)**: $22.500 + $13.500 (adicional) = $36.000  
- **Grupo Familiar**: Base $91.000 + adicionales por deporte.

## 6. Diagrama de Arquitectura (Mermaid)

```mermaid
erDiagram
    SOCIO ||--o{ ASISTENCIA : "registrado"
    SOCIO ||--o| CARNET : "posee"
    SOCIO ||--o{ CUOTA : "genera"
    ACTIVIDAD ||--o{ TARIFA : "define"
    CUOTA }|--|| TARIFA : "calculada"
    SOCIO }|--|| ACTIVIDAD : "asociado"
```

## 7. Instrucciones para el Agente (Cursor)

1. **Validación de Carnet**: Generar un QR dinámico que cambie periódicamente para evitar plagio \[12, 18]. El color o estado del carnet debe cambiar si el socio tiene deudas pendientes en la colección `CUOTA` \[3, 19].  
2. **Interfaz Manager**: Diseñar una lista alfabética con fotos para la toma de asistencia rápida \[10].  
3. **Proceso de Registro**: Al ingresar DNI, verificar existencia. Si existe, pedir password; si no, permitir registro de los 6 campos obligatorios \[5, 6].  
4. **Cálculo de Deuda**: Implementar la función de actualización de deuda según los valores de la tabla `tarifas` vigente \[13].

