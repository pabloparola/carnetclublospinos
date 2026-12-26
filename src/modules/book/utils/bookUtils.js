import {
  DEPORTES,
  PERMISSIONS,
  ROLES,
  canManageSport,
  hasAnyRole,
  hasPermission
} from '@/services/auth/permissions'
import { getCategoriasDeporte } from '@/modules/manager/utils/categorizacion'

export const MAX_BOOK_FOTOS = 3
export const MAX_BOOK_IMAGE_BYTES = 8 * 1024 * 1024 // 8 MB

function extractTimestampMs(ts) {
  if (!ts) return 0
  if (typeof ts === 'number') return ts
  if (typeof ts.toMillis === 'function') return ts.toMillis()
  if (typeof ts.toDate === 'function') return ts.toDate().getTime()
  if (ts instanceof Date) return ts.getTime()
  const parsed = Date.parse(String(ts))
  return Number.isNaN(parsed) ? 0 : parsed
}

/**
 * Ordena encuentros estrictamente del más nuevo al más viejo (`fecha` descendente,
 * desempate por `createdAt` descendente).
 */
export function sortEncuentrosDesc(encuentros = []) {
  return (encuentros || [])
    .filter(Boolean)
    .slice()
    .sort((a, b) => {
      const byFecha = String(b.fecha || '').localeCompare(String(a.fecha || ''))
      if (byFecha !== 0) return byFecha
      const byCreated = extractTimestampMs(b.createdAt) - extractTimestampMs(a.createdAt)
      if (byCreated !== 0) return byCreated
      return String(b.id || '').localeCompare(String(a.id || ''))
    })
}

/**
 * Devuelve exactamente el encuentro más reciente de cada combinación `deporte + categoria`,
 * enriquecido con `totalEnCategoria`, ordenado del más nuevo al más viejo.
 */
export function getUltimosPorCategoria(encuentros = []) {
  const ordered = sortEncuentrosDesc(encuentros)
  const counts = new Map()
  const latestMap = new Map()

  for (const item of ordered) {
    const deporte = String(item.deporte || '').trim().toUpperCase()
    const categoria = String(item.categoria || '').trim()
    const key = `${deporte}::${categoria}`
    counts.set(key, (counts.get(key) || 0) + 1)
    if (!latestMap.has(key)) {
      latestMap.set(key, item)
    }
  }

  return Array.from(latestMap.entries()).map(([key, item]) => ({
    ...item,
    totalEnCategoria: counts.get(key) || 1
  }))
}

export function filterEncuentros(encuentros = [], { deporte = '', categoria = '', search = '' } = {}) {
  const depFilter = String(deporte || '').trim().toUpperCase()
  const catFilter = String(categoria || '').trim().toLowerCase()
  const q = String(search || '').trim().toLowerCase()

  return sortEncuentrosDesc(encuentros).filter((item) => {
    if (depFilter && String(item.deporte || '').trim().toUpperCase() !== depFilter) {
      return false
    }
    if (catFilter && String(item.categoria || '').trim().toLowerCase() !== catFilter) {
      return false
    }
    if (q) {
      const haystack = [
        item.titulo,
        item.rival,
        item.resultado,
        item.resena,
        item.categoria,
        item.deporte,
        item.fecha
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })
}

export function validateExternalAlbumUrl(raw) {
  const clean = String(raw || '').trim()
  if (!clean) {
    return { valid: true, url: '', error: '' }
  }
  try {
    const parsed = new URL(clean)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        url: '',
        error: 'El enlace al resto de las fotos debe comenzar con https:// o http://.'
      }
    }
    return { valid: true, url: parsed.toString(), error: '' }
  } catch {
    return {
      valid: false,
      url: '',
      error: 'Ingresá una URL válida para el álbum externo (ej. https://photos.app.goo.gl/...).'
    }
  }
}

export function validateBookImageFile(file) {
  if (!file) {
    return { valid: false, error: 'Seleccioná una imagen válida.' }
  }
  const type = String(file.type || '').toLowerCase()
  if (!type.startsWith('image/')) {
    return { valid: false, error: 'Solo se permiten archivos de imagen (JPG, PNG o WebP).' }
  }
  if (Number(file.size || 0) > MAX_BOOK_IMAGE_BYTES) {
    return { valid: false, error: 'Cada foto debe pesar como máximo 8 MB.' }
  }
  return { valid: true, error: '' }
}

export function validateEncuentroPayload({
  deporte = '',
  categoria = '',
  fecha = '',
  titulo = '',
  fotos = [],
  linkAlbumExterno = ''
} = {}) {
  const errors = []
  const dep = String(deporte || '').trim().toUpperCase()
  const validDeportes = DEPORTES.map((d) => d.id)
  if (!validDeportes.includes(dep)) {
    errors.push('Seleccioná un deporte válido (Rugby o Hockey).')
  }

  const cat = String(categoria || '').trim()
  const allowedCats = getCategoriasDeporte(dep)
  if (!cat || (allowedCats.length > 0 && !allowedCats.includes(cat))) {
    errors.push('Seleccioná una categoría válida para el deporte elegido.')
  }

  const cleanFecha = String(fecha || '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanFecha)) {
    errors.push('Ingresá una fecha válida (AAAA-MM-DD).')
  }

  const cleanTitulo = String(titulo || '').trim()
  if (cleanTitulo.length < 3) {
    errors.push('Ingresá un título de al menos 3 caracteres para el encuentro.')
  }

  const fotosList = Array.isArray(fotos) ? fotos.filter((f) => f && f.url) : []
  if (fotosList.length === 0) {
    errors.push('Cargá al menos 1 foto del encuentro (máximo 3).')
  } else if (fotosList.length > MAX_BOOK_FOTOS) {
    errors.push(`Se permiten como máximo ${MAX_BOOK_FOTOS} fotos por partido o encuentro.`)
  }

  const urlCheck = validateExternalAlbumUrl(linkAlbumExterno)
  if (!urlCheck.valid) {
    errors.push(urlCheck.error)
  }

  return {
    valid: errors.length === 0,
    errors,
    normalizedUrl: urlCheck.url
  }
}

export function formatFechaAR(isoDate) {
  const clean = String(isoDate || '').trim()
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return clean || '—'
  return `${match[3]}/${match[2]}/${match[1]}`
}

/**
 * Un usuario puede ver el Book si es staff activo O si es un socio aprobado/activo con código asignado.
 */
export function canViewBook(socio, profile) {
  if (profile && profile.activo !== false) {
    const isStaff = hasAnyRole(profile.roles, [
      ROLES.ADMIN,
      ROLES.ADMINISTRATIVO,
      ROLES.MANAGER,
      ROLES.CAJERO,
      ROLES.PORTERO
    ])
    if (isStaff) return true
  }
  return Boolean(socio && socio.estado === 'activo' && String(socio.codigo || '').trim())
}

export function canManageBookForDeporte(profile, deporte) {
  if (!profile || profile.activo === false) return false
  if (!hasPermission(profile.roles, PERMISSIONS.BOOK_MANAGE)) return false
  return canManageSport(profile, deporte)
}

export function getAllowedBookDeportes(profile) {
  return DEPORTES.filter((d) => canManageBookForDeporte(profile, d.id))
}
