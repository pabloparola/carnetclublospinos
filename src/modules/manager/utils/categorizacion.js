export const CATEGORIAS_RUGBY = Object.freeze([
  'Escuelita',
  'M8',
  'M9',
  'M10',
  'M11',
  'M12',
  'M13',
  'M14',
  'M15',
  'M16',
  'M17',
  'M18',
  'M19',
  'Plantel Superior',
  'Veteranos'
])

export const CATEGORIAS_HOCKEY = Object.freeze([
  'Décima',
  'Novena',
  'Octava',
  'Séptima',
  'Sexta',
  'Quinta',
  'Mayores',
  'Cuarta'
])

export const CATEGORIAS_POR_DEPORTE = Object.freeze({
  RUGBY: CATEGORIAS_RUGBY,
  HOCKEY: CATEGORIAS_HOCKEY
})

export const MAX_DIAS_ATRAS_ASISTENCIA = 15

export function getCategoriasDeporte(deporte) {
  const key = String(deporte || '').trim().toUpperCase()
  return CATEGORIAS_POR_DEPORTE[key] || []
}

export function extractBirthYear(nacimiento) {
  if (!nacimiento) return null
  if (nacimiento instanceof Date && !Number.isNaN(nacimiento.getTime())) {
    return nacimiento.getFullYear()
  }
  const str = String(nacimiento).trim()
  const match = str.match(/^(\d{4})/)
  if (!match) return null
  const year = Number(match[1])
  return Number.isInteger(year) && year >= 1900 && year <= 2100 ? year : null
}

/**
 * Calcula la categoría deportiva sugerida según año de nacimiento.
 * Rugby: Escuelita (<8), M8..M14 (Infantiles), M15..M19 (Juveniles), Plantel Superior (>=20).
 *        (Veteranos >=35 y M19->Plantel Superior son reclasificaciones manuales del manager).
 * Hockey (divisiones cada 2 años, alineado con 2026 en agents.md y proyectable):
 *        Décima (<=8 / 2018-2019), Novena (9-10 / 2016-2017), Octava (11-12 / 2014-2015),
 *        Séptima (13-14 / 2012-2013), Sexta (15-16 / 2010-2011), Quinta (17-18 / 2008-2009),
 *        Mayores (19-35 / 2007 o ant.), Cuarta (>=36 / 1990 o ant.).
 */
export function calcularCategoriaSugerida(deporte, nacimiento, anioReferencia = new Date().getFullYear()) {
  const key = String(deporte || '').trim().toUpperCase()
  const birthYear = extractBirthYear(nacimiento)
  if (!birthYear) return ''

  const edad = anioReferencia - birthYear
  if (edad < 0) return ''

  if (key === 'RUGBY') {
    if (edad < 8) return 'Escuelita'
    if (edad <= 19) return `M${edad}`
    return 'Plantel Superior'
  }

  if (key === 'HOCKEY') {
    if (edad <= 8) return 'Décima'
    if (edad <= 10) return 'Novena'
    if (edad <= 12) return 'Octava'
    if (edad <= 14) return 'Séptima'
    if (edad <= 16) return 'Sexta'
    if (edad <= 18) return 'Quinta'
    if (edad <= 35) return 'Mayores'
    return 'Cuarta'
  }

  return ''
}

export function isSocioElegibleDeporte(socio) {
  if (!socio) return false
  const act = String(socio.actividadId || '').trim().toUpperCase()
  if (act === 'COLABORADOR' || socio.permiteDeporte === false) return false
  if (socio.estado === 'baja' || socio.estado === 'rechazado') return false
  return act === 'RUGBY' || act === 'HOCKEY'
}

export function getCategoriaEfectiva(socio, anioReferencia = new Date().getFullYear()) {
  if (!socio) return ''
  const manual = String(socio.categoria || '').trim()
  if (manual) return manual
  return calcularCategoriaSugerida(socio.actividadId, socio.nacimiento, anioReferencia)
}

export function isSocioHabilitadoDeporte(socio) {
  if (!isSocioElegibleDeporte(socio)) return false
  if (Array.isArray(socio.categoriasHabilitadas)) {
    return socio.categoriasHabilitadas.length > 0
  }
  // Si todavía no tiene `categoriasHabilitadas` seteado explícitamente, un socio activo está habilitado por defecto
  return socio.estado === 'activo'
}

export function sortSociosAlfabeticamente(socios = []) {
  return [...socios].sort((a, b) => {
    const apA = String(a?.apellido || '').trim().toUpperCase()
    const apB = String(b?.apellido || '').trim().toUpperCase()
    const cmpAp = apA.localeCompare(apB, 'es')
    if (cmpAp !== 0) return cmpAp
    const nomA = String(a?.nombre || '').trim().toUpperCase()
    const nomB = String(b?.nombre || '').trim().toUpperCase()
    return nomA.localeCompare(nomB, 'es')
  })
}

export function formatLocalDate(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getMinAttendanceDate(today = new Date()) {
  const copy = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  copy.setDate(copy.getDate() - MAX_DIAS_ATRAS_ASISTENCIA)
  return formatLocalDate(copy)
}

/**
 * Valida que la fecha `YYYY-MM-DD` esté dentro de la ventana permitida:
 * entre hoy y 15 días atrás (inclusive), sin permitir fechas futuras.
 */
export function isFechaAsistenciaValida(fechaStr, today = new Date()) {
  const match = String(fechaStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const target = new Date(year, month - 1, day)
  if (
    target.getFullYear() !== year ||
    target.getMonth() !== month - 1 ||
    target.getDate() !== day
  ) {
    return false
  }

  const todayLocal = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const diffDays = Math.round((todayLocal.getTime() - target.getTime()) / 86400000)
  return diffDays >= 0 && diffDays <= MAX_DIAS_ATRAS_ASISTENCIA
}

export function slugCategoria(categoria) {
  return String(categoria || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function buildAsistenciaDocId({ deporte, categoria, fecha, socioId }) {
  const dep = String(deporte || '').trim().toUpperCase()
  const cat = slugCategoria(categoria)
  const f = String(fecha || '').trim()
  return `${dep}_${cat}_${f}_${socioId}`
}
