# Spec: modulo-managers

## Requirements & Scenarios

### 1. Categorización automática y cambio manual
- **Given:** Un socio deportivo (`actividadId` = `RUGBY` o `HOCKEY`, `permiteDeporte !== false`) con fecha de nacimiento cargada.
- **When:** El manager consulta el padrón de su deporte.
- **Then:** El sistema calcula y sugiere la categoría según año de nacimiento (`Escuelita`..`M19`/`Plantel Superior` en Rugby; `Décima`..`Quinta`/`Mayores`/`Cuarta` en Hockey) y permite al manager cambiar manualmente la categoría a cualquiera del deporte (incluyendo `Veteranos` en Rugby) y habilitar/deshabilitar al socio en esa categoría.
- **Edge case:** Un socio con `actividadId === 'COLABORADOR'` (`permiteDeporte === false`) queda excluido de categorías deportivas y no puede habilitarse ni figurar en asistencia.

### 2. Toma de asistencia rápida (lista alfabética con fotos)
- **Given:** Un manager selecciona un deporte asignado, una categoría y una fecha válida (`hoy - 15 días <= fecha <= hoy`).
- **When:** Marca presente/ausente y guarda la asistencia.
- **Then:** Los socios habilitados en esa categoría se muestran ordenados alfabéticamente por `apellido` y `nombre` con su `fotoAprobada` (nunca `foto` sin aprobar), y se persiste 1 documento por asistencia (`asistencias/{deporte}_{categoriaSlug}_{fecha}_{socioId}`) mediante `writeBatch`.

### 3. Restricción de ventana de 15 días
- **When:** Se intenta cargar o modificar asistencia con fecha mayor a hoy o anterior a 15 días atrás.
- **Then:** El sistema bloquea la operación con un mensaje claro.
