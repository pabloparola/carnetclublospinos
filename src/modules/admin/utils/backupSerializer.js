export const BACKUP_SCHEMA_VERSION = 1

export const BACKUP_COLLECTIONS = Object.freeze([
  { name: 'socios', label: 'Socios', description: 'Padrón de socios, datos personales, estado y fotos aprobadas.' },
  { name: 'grupos_familiares', label: 'Grupos Familiares', description: 'Grupos familiares (titular + asociados) y su vínculo de facturación.' },
  { name: 'usuarios', label: 'Usuarios y Roles', description: 'Perfiles de acceso RBAC y deportes asignados.' },
  { name: 'dnis', label: 'Índice de DNIs', description: 'Registro de unicidad DNI → socio/UID.' },
  { name: 'contadores', label: 'Numeradores', description: 'Numerador correlativo de socios.' },
  { name: 'tarifas', label: 'Tarifas Vigentes', description: 'Valores base y adicionales por actividad/categoría.' },
  { name: 'cuotas', label: 'Cuotas y Cobros', description: 'Cuotas emitidas, pagos imputados y métodos de pago.' },
  {
    name: 'anulaciones_cuotas',
    label: 'Anulaciones de Cobros',
    description: 'Registro inmutable de auditoría de anulaciones (restauración solo agrega faltantes).',
    createOnly: true
  },
  {
    name: 'ajustes_cuotas',
    label: 'Ajustes de Cuotas',
    description: 'Registro inmutable de ajustes/condonaciones excepcionales sin importe (solo agrega faltantes).',
    createOnly: true
  },
  {
    name: 'facturaciones_mensuales',
    label: 'Facturaciones Mensuales',
    description: 'Historial inmutable de corridas de facturación masiva mensual (solo agrega faltantes).',
    createOnly: true
  },
  {
    name: 'accesos_porteria',
    label: 'Accesos de Portería',
    description: 'Registro inmutable de controles e ingresos validados en Portería (solo agrega faltantes).',
    createOnly: true
  },
  {
    name: 'comprobantes',
    label: 'Comprobantes de Pago',
    description: 'Recibos emitidos con código QR único de verificación y estado vigente/anulado.'
  },
  {
    name: 'pagos_intentos',
    label: 'Intentos de Pago Online',
    description: 'Registro de intentos de pago iniciados por Mercado Pago (solo agrega faltantes).',
    createOnly: true
  },
  {
    name: 'pagos_mp_procesados',
    label: 'Pagos MP Procesados',
    description: 'Registro inmutable de paymentId acreditados por webhook para idempotencia (solo agrega faltantes).',
    createOnly: true
  },
  { name: 'asistencias', label: 'Asistencias', description: 'Registros de asistencia por deporte, categoría y fecha.' },
  { name: 'mail_templates', label: 'Plantillas de Mail', description: 'Plantillas editables de correos del sistema.' },
  { name: 'config_landing', label: 'Fotos de Landing', description: 'Configuración de fotos del Hero y de cada deporte en la página de inicio.' },
  { name: 'book_encuentros', label: 'Book de Encuentros', description: 'Álbum privado de partidos y encuentros por deporte y categoría (hasta 3 fotos y link externo).' },
  { name: 'actividades', label: 'Actividades', description: 'Catálogo de actividades configuradas en Firestore.' }
])

/**
 * Colecciones declaradas en firestore.rules que se excluyen explícitamente del backup
 * por ser colas efímeras/operativas (no estado maestro del club).
 */
export const BACKUP_EXCLUDED_COLLECTIONS = Object.freeze(['mail', 'config_secretos'])

export const ALLOWED_COLLECTION_MAP = Object.freeze(
  BACKUP_COLLECTIONS.reduce((acc, col) => {
    acc[col.name] = col
    return acc
  }, {})
)

/**
 * Serializa recursivamente valores de Firestore preservando Timestamps y Dates
 * para que puedan reconstruirse sin pérdida de tipo al restaurar.
 */
export function serializeFirestoreValue(val) {
  if (val === null || val === undefined) return val
  if (typeof val === 'object' && typeof val.toDate === 'function') {
    const dt = val.toDate()
    return {
      __type: 'timestamp',
      iso: Number.isNaN(dt.getTime()) ? new Date(0).toISOString() : dt.toISOString()
    }
  }
  if (val instanceof Date) {
    return {
      __type: 'timestamp',
      iso: Number.isNaN(val.getTime()) ? new Date(0).toISOString() : val.toISOString()
    }
  }
  if (Array.isArray(val)) {
    return val.map((item) => serializeFirestoreValue(item))
  }
  if (typeof val === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(val)) {
      if (v === undefined) continue
      out[k] = serializeFirestoreValue(v)
    }
    return out
  }
  return val
}

/**
 * Reconstruye valores serializados de un backup.
 * `timestampFactory` recibe un `Date` y devuelve el tipo Timestamp de Firestore (o Date por defecto).
 */
export function deserializeFirestoreValue(val, timestampFactory = (d) => d) {
  if (val === null || val === undefined) return val
  if (Array.isArray(val)) {
    return val.map((item) => deserializeFirestoreValue(item, timestampFactory))
  }
  if (typeof val === 'object') {
    if (val.__type === 'timestamp' && typeof val.iso === 'string') {
      const parsed = new Date(val.iso)
      return Number.isNaN(parsed.getTime()) ? val.iso : timestampFactory(parsed)
    }
    const out = {}
    for (const [k, v] of Object.entries(val)) {
      out[k] = deserializeFirestoreValue(v, timestampFactory)
    }
    return out
  }
  return val
}

export function buildBackupFilename(now = new Date()) {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return `backup-club-los-pinos-${y}-${m}-${d}_${hh}${mm}.json`
}

export function buildBackupPayload({
  collectionsData = {},
  exportedBy = null,
  projectId = 'carnet-club-los-pinos',
  now = new Date()
}) {
  const collections = {}
  const counts = {}
  let totalDocs = 0

  for (const col of BACKUP_COLLECTIONS) {
    const rawList = Array.isArray(collectionsData[col.name]) ? collectionsData[col.name] : []
    const serializedDocs = rawList
      .filter((docItem) => docItem && typeof docItem.id === 'string' && docItem.id.trim())
      .map((docItem) => ({
        id: docItem.id,
        data: serializeFirestoreValue(docItem.data || {})
      }))
    collections[col.name] = serializedDocs
    counts[col.name] = serializedDocs.length
    totalDocs += serializedDocs.length
  }

  return {
    metadata: {
      app: 'carnet-club-los-pinos',
      projectId,
      version: BACKUP_SCHEMA_VERSION,
      exportedAt: now.toISOString(),
      exportedBy: exportedBy
        ? {
            uid: exportedBy.uid || '',
            email: exportedBy.email || '',
            nombre: exportedBy.nombre || ''
          }
        : null,
      totalDocs,
      counts
    },
    collections
  }
}

export function validateBackupPayload(raw) {
  const errors = []
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['El archivo JSON no contiene un objeto de backup válido.'], summary: null, payload: null }
  }

  const meta = raw.metadata
  if (!meta || typeof meta !== 'object') {
    errors.push('Falta la sección "metadata" en el archivo de backup.')
  } else if (meta.version !== BACKUP_SCHEMA_VERSION) {
    errors.push(`Versión de backup no soportada (${meta.version ?? 'desconocida'}). Esperada: ${BACKUP_SCHEMA_VERSION}.`)
  }

  const cols = raw.collections
  if (!cols || typeof cols !== 'object' || Array.isArray(cols)) {
    errors.push('Falta la sección "collections" en el archivo de backup.')
  }

  if (errors.length > 0) {
    return { valid: false, errors, summary: null, payload: null }
  }

  const normalizedCollections = {}
  const summaryCollections = []
  let totalDocs = 0

  for (const [colName, docsList] of Object.entries(cols)) {
    const colDef = ALLOWED_COLLECTION_MAP[colName]
    if (!colDef) {
      errors.push(`Colección no permitida en el backup: "${colName}".`)
      continue
    }
    if (!Array.isArray(docsList)) {
      errors.push(`La colección "${colName}" debe contener un arreglo de documentos.`)
      continue
    }
    for (let i = 0; i < docsList.length; i += 1) {
      const item = docsList[i]
      if (!item || typeof item.id !== 'string' || !item.id.trim() || !item.data || typeof item.data !== 'object' || Array.isArray(item.data)) {
        errors.push(`Documento inválido en "${colName}" (índice ${i}): se requiere { id: string, data: object }.`)
        break
      }
    }
    normalizedCollections[colName] = docsList
    summaryCollections.push({
      name: colName,
      label: colDef.label,
      description: colDef.description,
      createOnly: Boolean(colDef.createOnly),
      count: docsList.length
    })
    totalDocs += docsList.length
  }

  if (errors.length > 0) {
    return { valid: false, errors, summary: null, payload: null }
  }

  if (summaryCollections.length === 0) {
    return {
      valid: false,
      errors: ['El archivo no contiene colecciones reconocidas para restaurar.'],
      summary: null,
      payload: null
    }
  }

  // Ordenar según BACKUP_COLLECTIONS
  const orderMap = new Map(BACKUP_COLLECTIONS.map((c, idx) => [c.name, idx]))
  summaryCollections.sort((a, b) => (orderMap.get(a.name) ?? 99) - (orderMap.get(b.name) ?? 99))

  return {
    valid: true,
    errors: [],
    summary: {
      version: meta.version,
      projectId: meta.projectId || '',
      exportedAt: meta.exportedAt || '',
      exportedBy: meta.exportedBy || null,
      totalDocs,
      collections: summaryCollections
    },
    payload: {
      metadata: meta,
      collections: normalizedCollections
    }
  }
}

export function chunkOperations(items = [], chunkSize = 400) {
  const size = Math.max(1, Math.min(450, Number(chunkSize) || 400))
  const chunks = []
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size))
  }
  return chunks
}
