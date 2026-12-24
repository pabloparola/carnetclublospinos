# Spec: grupos-familiares

## Requirements & Scenarios

### 1. Exclusividad de pertenencia a Grupo Familiar
- **Given:** Un socio `A` es titular del grupo `Familia A` y un socio `B` es asociado en `Familia A`.
- **When:** Se intenta crear un nuevo grupo familiar con `B` como titular, o agregar a `B` o `A` como asociado de otro grupo.
- **Then:** Tanto la interfaz `/admin/grupos-familiares` como `GrupoFamiliarService.saveGrupo()` rechazan la operación explicando que un socio solo puede pertenecer a un único grupo familiar.
- **And:** Cada integrante (titular o asociado) conserva su propia `actividadId` (con o sin deporte).

### 2. Permisos de gestión de Grupos Familiares
- **Given:** Un usuario con rol `admin`, `administrativo` o `cajero` accede a `/admin/grupos-familiares`.
- **Then:** Puede crear, editar (agregar/quitar asociados) y disolver grupos familiares.
- **Given:** Un usuario con rol `socio`, `manager` o `portero` intenta acceder a `/admin/grupos-familiares`.
- **Then:** El router bloquea el acceso y redirige a `/dashboard?denied=1`.

### 3. Cálculo de cuota familiar y facturación exclusiva en el Titular
- **Given:** Un grupo familiar encabezado por titular `T` (plan `EFECTIVO_TRANSFERENCIA`) con asociados activos `H1` (Hockey Infantil, adicional `$7.500`) y `H2` (Adherente, adicional `$0`).
- **When:** Se calcula la cuota familiar o se ejecuta la Facturación Masiva Mensual.
- **Then:**
  - Solo el titular `T` recibe cuota mensual (`tarifaCodigo: 'GRUPO_FAMILIAR'`) por `Base $91.000 + $7.500 + $0 = $98.500` (o `-10%` si el titular tiene `planPago: 'TARJETA_CREDITO'`), guardando `detalleGrupoFamiliar` e `integrantesUids`.
  - Los asociados `H1` y `H2` se omiten automáticamente en Facturación Masiva (`cubiertosPorGrupo`) y no permiten emitir cuota individual en `/caja` (mostrando acceso directo a la cuenta del titular).

### 4. Reflejo de cuenta familiar en el Carnet Digital (`/dashboard`) de asociados
- **Given:** Un socio asociado abre `/dashboard` mientras el titular del grupo tiene cuotas impagas en mora.
- **When:** `SocioDashboard` consulta cuotas por `uid` y por `integrantesUids`.
- **Then:** El carnet del asociado refleja el estado de cuenta corriente del grupo familiar (al día / vencida / en mora).
