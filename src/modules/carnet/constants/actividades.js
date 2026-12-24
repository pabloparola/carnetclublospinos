export const ACTIVIDADES_PRINCIPALES = Object.freeze([
  {
    codigo: 'RUGBY',
    nombre: 'Rugby',
    descripcion: 'Actividad principal de rugby del club',
    tipo: 'Rugby',
    deportePrincipal: 'RUGBY',
    permiteDeporte: true,
    cobraCuota: true
  },
  {
    codigo: 'HOCKEY',
    nombre: 'Hockey',
    descripcion: 'Actividad principal de hockey del club',
    tipo: 'Hockey',
    deportePrincipal: 'HOCKEY',
    permiteDeporte: true,
    cobraCuota: true
  },
  {
    codigo: 'ACTIVO',
    nombre: 'Socio Activo',
    descripcion: 'Socios activos sin actividad deportiva específica',
    tipo: 'Activo',
    deportePrincipal: '',
    permiteDeporte: false,
    cobraCuota: true
  },
  {
    codigo: 'ADHERENTE',
    nombre: 'Socio Adherente',
    descripcion: 'Socios adherentes con beneficios reducidos',
    tipo: 'Adherente',
    deportePrincipal: '',
    permiteDeporte: false,
    cobraCuota: true
  },
  {
    codigo: 'COLABORADOR',
    nombre: 'Colaborador',
    descripcion: 'Colaboradores del club (no habilitados para actividades deportivas, exentos de cuota)',
    tipo: 'Colaborador',
    deportePrincipal: '',
    permiteDeporte: false,
    cobraCuota: false
  }
])

export function getActividadMeta(codigo) {
  const clean = String(codigo || '').trim().toUpperCase()
  return ACTIVIDADES_PRINCIPALES.find((a) => a.codigo === clean) || null
}

export function esColaborador(codigo) {
  return String(codigo || '').trim().toUpperCase() === 'COLABORADOR'
}
