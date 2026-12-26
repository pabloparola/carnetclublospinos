import crypto from 'node:crypto'

export const EXTERNAL_REF_PREFIX = 'clp1'

const COMPROBANTE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const DEFAULT_TARIFAS_BASE = Object.freeze({
  ADHERENTE: { codigo: 'ADHERENTE', nombre: 'Adherente', montoBase: 21000, montoAdicional: 0 },
  ACTIVO: { codigo: 'ACTIVO', nombre: 'Socio Activo', montoBase: 25000, montoAdicional: 0 },
  RUGBY_INFANTIL: { codigo: 'RUGBY_INFANTIL', nombre: 'Infantil (Rugby)', montoBase: 15000, montoAdicional: 0 },
  RUGBY_JUVENIL: { codigo: 'RUGBY_JUVENIL', nombre: 'Juvenil (Rugby)', montoBase: 22000, montoAdicional: 0 },
  RUGBY_MAYOR: { codigo: 'RUGBY_MAYOR', nombre: 'Plantel Superior / Veteranos (Rugby)', montoBase: 26000, montoAdicional: 0 },
  HOCKEY_INFANTIL: { codigo: 'HOCKEY_INFANTIL', nombre: 'Infantil (Hockey)', montoBase: 13000, montoAdicional: 7500 },
  HOCKEY_CADETE: { codigo: 'HOCKEY_CADETE', nombre: 'Cadete (Hockey)', montoBase: 22500, montoAdicional: 13500 },
  HOCKEY_MAYOR: { codigo: 'HOCKEY_MAYOR', nombre: 'Mayores / Cuarta (Hockey)', montoBase: 25000, montoAdicional: 15000 },
  GRUPO_FAMILIAR: { codigo: 'GRUPO_FAMILIAR', nombre: 'Grupo Familiar (Base)', montoBase: 91000, montoAdicional: 0 }
})

export function normalizeDni(raw) {
  return String(raw || '').replace(/\D+/g, '').trim()
}

export function isValidDni(dni) {
  const clean = normalizeDni(dni)
  return clean.length >= 6 && clean.length <= 10
}

export function getLocalDateStringAR(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
  return formatter.format(date)
}

export function buildExternalReference(socioId, intentoId) {
  const cleanSocio = String(socioId || '').trim()
  const cleanIntento = String(intentoId || '').trim()
  if (!cleanSocio || !cleanIntento) {
    throw new Error('socioId e intentoId son obligatorios para external_reference.')
  }
  return `${EXTERNAL_REF_PREFIX}|${cleanSocio}|${cleanIntento}`
}

export function parseExternalReference(rawRef) {
  const clean = String(rawRef || '').trim()
  const parts = clean.split('|')
  if (parts.length !== 3 || parts[0] !== EXTERNAL_REF_PREFIX || !parts[1] || !parts[2]) {
    return { valid: false, socioId: '', intentoId: '' }
  }
  return {
    valid: true,
    socioId: parts[1],
    intentoId: parts[2]
  }
}

/**
 * Calcula el importe vigente de una cuota impaga para Mercado Pago (valor lista vigente,
 * aplicando Regla de Oro, sin descuento de tarjeta ni recargo).
 */
export function calcularMontoCuotaVigenteServer(cuota, tarifasMap = {}) {
  if (!cuota) return 0
  if (cuota.estado === 'pagada') {
    return Number(cuota.montoPagado ?? cuota.montoOriginal ?? 0)
  }
  if (cuota.estado === 'ajustada') return 0

  if (cuota.esGrupoFamiliar || cuota.tarifaCodigo === 'GRUPO_FAMILIAR') {
    const baseTarifa = tarifasMap.GRUPO_FAMILIAR || DEFAULT_TARIFAS_BASE.GRUPO_FAMILIAR
    const baseGrupo = Number(baseTarifa?.montoBase || 0) + Number(baseTarifa?.montoAdicional || 0)
    let adicionales = 0
    if (Array.isArray(cuota.detalleGrupoFamiliar) && cuota.detalleGrupoFamiliar.length > 0) {
      for (const item of cuota.detalleGrupoFamiliar) {
        const t = item.tarifaCodigo ? tarifasMap[item.tarifaCodigo] || DEFAULT_TARIFAS_BASE[item.tarifaCodigo] : null
        adicionales += t ? Number(t.montoAdicional || 0) : Number(item.adicional || 0)
      }
    } else {
      adicionales = Number(cuota.montoAdicionalesGrupo || 0)
    }
    return Math.round(baseGrupo + adicionales)
  }

  const tarifa = cuota.tarifaCodigo
    ? tarifasMap[cuota.tarifaCodigo] || DEFAULT_TARIFAS_BASE[cuota.tarifaCodigo]
    : null
  if (tarifa) {
    return Math.round(Number(tarifa.montoBase || 0) + Number(tarifa.montoAdicional || 0))
  }
  return Math.round(Number(cuota.montoOriginal || 0))
}

export function sortPendientesFifo(cuotas = []) {
  return (cuotas || [])
    .filter((c) => c && c.estado === 'pendiente')
    .slice()
    .sort((a, b) => String(a.periodo || '').localeCompare(String(b.periodo || '')))
}

/**
 * Valida en servidor que `requestedIds` sea un prefijo consecutivo estricto desde la cuota
 * impaga más antigua (FIFO) — permite 1 o más cuotas consecutivas, rechaza salteadas o ya pagadas.
 */
export function validateFifoSelection(allCuotas = [], requestedIds = []) {
  if (!Array.isArray(requestedIds) || requestedIds.length === 0) {
    return {
      valid: false,
      code: 'EMPTY',
      message: 'Debés seleccionar al menos una cuota pendiente para pagar.'
    }
  }

  const cleanIds = requestedIds.map((id) => String(id || '').trim()).filter(Boolean)
  const uniqueIds = new Set(cleanIds)
  if (uniqueIds.size !== cleanIds.length) {
    return {
      valid: false,
      code: 'DUPLICATE',
      message: 'La selección contiene cuotas duplicadas.'
    }
  }

  const pendientes = sortPendientesFifo(allCuotas)
  const pendientesById = new Map(pendientes.map((c) => [String(c.id), c]))

  for (const id of cleanIds) {
    if (!pendientesById.has(id)) {
      return {
        valid: false,
        code: 'STALE',
        message: 'Una o más cuotas seleccionadas ya fueron pagadas, ajustadas o no pertenecen a esta cuenta. Actualizá la página.'
      }
    }
  }

  const expectedPrefix = pendientes.slice(0, cleanIds.length)
  for (const expected of expectedPrefix) {
    if (!uniqueIds.has(String(expected.id))) {
      return {
        valid: false,
        code: 'SKIPPED',
        message: `Debés abonar siempre desde la cuota más antigua sin saltear períodos (falta incluir ${expected.periodo}).`
      }
    }
  }

  return {
    valid: true,
    code: 'OK',
    selectedCuotas: expectedPrefix
  }
}

export function buildMercadoPagoPreferencePayload({
  intentoId,
  socio,
  cuotasSeleccionadas = [],
  montoTotal,
  publicOrigin = 'https://carnet-club-los-pinos.web.app',
  notificationUrl,
  backPath = '/pagar'
}) {
  const cleanOrigin = String(publicOrigin || 'https://carnet-club-los-pinos.web.app').replace(/\/+$/, '')
  const cleanBackPath = String(backPath || '/pagar').startsWith('/') ? backPath : `/${backPath}`
  const sep = cleanBackPath.includes('?') ? '&' : '?'
  const baseReturnUrl = `${cleanOrigin}${cleanBackPath}${sep}intento=${encodeURIComponent(intentoId)}`

  const items = cuotasSeleccionadas.map((c) => ({
    id: String(c.id),
    title: `Cuota ${c.periodo} — ${c.tarifaNombre || c.tarifaCodigo || 'Club Los Pinos'}`,
    quantity: 1,
    currency_id: 'ARS',
    unit_price: Number(c.montoVigente)
  }))

  return {
    items,
    external_reference: buildExternalReference(socio.id, intentoId),
    notification_url: notificationUrl || `${cleanOrigin}/api/pagos/webhook`,
    back_urls: {
      success: `${baseReturnUrl}&mp_status=approved`,
      pending: `${baseReturnUrl}&mp_status=pending`,
      failure: `${baseReturnUrl}&mp_status=failure`
    },
    auto_return: 'approved',
    statement_descriptor: 'CLUB LOS PINOS',
    metadata: {
      intento_id: intentoId,
      socio_id: socio.id,
      socio_codigo: socio.codigo || '',
      monto_total: Number(montoTotal)
    }
  }
}

/**
 * Decisión pura para procesar una notificación de pago de Mercado Pago de forma idempotente.
 */
export function evaluateWebhookPayment({ payment, intento, alreadyProcessed = false }) {
  if (alreadyProcessed) {
    return { action: 'NOOP_REPLAY', httpStatus: 200, reason: 'PAYMENT_ALREADY_PROCESSED' }
  }
  if (!payment || !intento) {
    return { action: 'IGNORE', httpStatus: 200, reason: 'MISSING_PAYMENT_OR_INTENTO' }
  }

  const parsedRef = parseExternalReference(payment.external_reference)
  if (!parsedRef.valid || parsedRef.intentoId !== intento.intentoId || parsedRef.socioId !== intento.socioId) {
    return { action: 'ERROR', httpStatus: 200, reason: 'EXTERNAL_REFERENCE_MISMATCH' }
  }

  if (intento.estado === 'APROBADO') {
    return { action: 'NOOP_REPLAY', httpStatus: 200, reason: 'INTENTO_ALREADY_APPROVED' }
  }

  const status = String(payment.status || '').toLowerCase()
  if (status === 'approved') {
    const paidAmount = Math.round(Number(payment.transaction_amount || 0))
    const expectedAmount = Math.round(Number(intento.montoTotal || 0))
    if (Math.abs(paidAmount - expectedAmount) > 1) {
      return {
        action: 'ERROR',
        httpStatus: 200,
        reason: 'AMOUNT_MISMATCH',
        paidAmount,
        expectedAmount
      }
    }
    return { action: 'APPROVE', httpStatus: 200, paidAmount }
  }

  if (['rejected', 'cancelled', 'refunded', 'charged_back'].includes(status)) {
    return {
      action: 'REJECT',
      httpStatus: 200,
      statusDetail: payment.status_detail || status
    }
  }

  return { action: 'KEEP_PENDING', httpStatus: 200, status }
}

export function createRateLimiter({ windowMs = 60_000, maxRequests = 25 } = {}) {
  const buckets = new Map()
  return function check(key, nowMs = Date.now()) {
    const k = String(key || 'unknown')
    const cutoff = nowMs - windowMs
    const prev = (buckets.get(k) || []).filter((ts) => ts > cutoff)
    if (prev.length >= maxRequests) {
      const oldest = prev[0]
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000))
      buckets.set(k, prev)
      return { allowed: false, retryAfterSeconds, remaining: 0 }
    }
    prev.push(nowMs)
    buckets.set(k, prev)
    return { allowed: true, retryAfterSeconds: 0, remaining: maxRequests - prev.length }
  }
}

export function generateComprobanteCodeServer(anio = new Date().getFullYear()) {
  const bytes = crypto.randomBytes(12)
  let token = ''
  for (let i = 0; i < 12; i += 1) {
    token += COMPROBANTE_ALPHABET[bytes[i] % COMPROBANTE_ALPHABET.length]
  }
  return `CLP-${anio}-${token}`
}

export function formatNumeroReciboServer(seq) {
  const num = Math.max(1, Number(seq) || 1)
  return `REC-${String(num).padStart(6, '0')}`
}

export function sanitizeSecretInput(raw) {
  return String(raw || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim()
}

export function maskSecret(raw) {
  const clean = sanitizeSecretInput(raw)
  if (!clean) return ''
  if (clean.length <= 8) return '••••••••'
  const prefixLen = Math.min(8, Math.max(4, clean.length - 8))
  const prefix = clean.slice(0, prefixLen)
  const suffix = clean.slice(-4)
  return `${prefix}••••${suffix}`
}

export function detectMpTokenMode(token) {
  const clean = sanitizeSecretInput(token)
  if (!clean) return 'SIN_CONFIGURAR'
  if (clean.startsWith('TEST-')) return 'SANDBOX'
  if (clean.startsWith('APP_USR-')) return 'PRODUCCION'
  return 'DESCONOCIDO'
}

/**
 * Resuelve la credencial efectiva priorizando la configuración guardada desde el panel admin
 * (`config_secretos`) y cayendo al valor de Firebase Secret Manager si no hay valor web.
 */
export function resolveEffectiveSecret(webValue, envValue) {
  const cleanWeb = sanitizeSecretInput(webValue)
  if (cleanWeb) return { value: cleanWeb, fuente: 'web' }
  const cleanEnv = sanitizeSecretInput(envValue)
  if (cleanEnv) return { value: cleanEnv, fuente: 'secret_manager' }
  return { value: '', fuente: 'ninguno' }
}
