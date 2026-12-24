export const CARNET_QR_PREFIX = 'CLP1'
export const CARNET_QR_WINDOW_SECONDS = 60
export const CARNET_QR_MAX_SLOT_DRIFT = 1 // Tolerancia de ±1 minuto por desfase de reloj
const CARNET_QR_SALT = 'CLUB_LOS_PINOS_CARNET_QR_2026_V1'

/**
 * Hash determinístico síncrono de 64 bits (doble FNV-1a mix) en hex de 8 chars.
 * Funciona 100% offline y en cualquier navegador/entorno sin requerir SubtleCrypto async.
 */
function computeSignature(uid, slot) {
  const input = `${CARNET_QR_SALT}|${String(uid || '').trim()}|${Number(slot)}`
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i)
    h1 ^= ch
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= ch + (i * 31)
    h2 = Math.imul(h2, 0x85ebca6b)
  }
  const combined = ((h1 >>> 0) ^ ((h2 >>> 0) << 1) ^ (h2 >>> 15)) >>> 0
  return combined.toString(16).toUpperCase().padStart(8, '0')
}

export function getCarnetQrSlot(nowMs = Date.now()) {
  return Math.floor(Number(nowMs) / (CARNET_QR_WINDOW_SECONDS * 1000))
}

export function getSecondsUntilNextQrRotation(nowMs = Date.now()) {
  const windowMs = CARNET_QR_WINDOW_SECONDS * 1000
  const elapsed = Number(nowMs) % windowMs
  const remaining = Math.ceil((windowMs - elapsed) / 1000)
  return remaining > 0 ? remaining : CARNET_QR_WINDOW_SECONDS
}

/**
 * Genera el payload de QR dinámico para el carnet del socio.
 * Formato: `CLP1|<uid>|<slot>|<sig8>`
 */
export function buildDynamicCarnetQr(uid, nowMs = Date.now()) {
  const cleanUid = String(uid || '').trim()
  if (!cleanUid) return ''
  const slot = getCarnetQrSlot(nowMs)
  const sig = computeSignature(cleanUid, slot)
  return `${CARNET_QR_PREFIX}|${cleanUid}|${slot}|${sig}`
}

/**
 * Parsea y valida un código QR escaneado en Portería.
 * Retorna:
 * - { valid: true, status: 'valid', uid, slot }
 * - { valid: false, status: 'expired', uid, slot, driftSlots, message } (posible captura de pantalla)
 * - { valid: false, status: 'invalid', uid: '', message } (formato o firma inválida)
 */
export function validateDynamicCarnetQr(rawValue, nowMs = Date.now()) {
  const raw = String(rawValue || '').trim()
  if (!raw) {
    return { valid: false, status: 'invalid', uid: '', message: 'Código QR vacío.' }
  }

  const parts = raw.split('|')
  if (parts.length !== 4 || parts[0] !== CARNET_QR_PREFIX) {
    return {
      valid: false,
      status: 'invalid',
      uid: '',
      message: 'El código QR no corresponde a un carnet dinámico oficial de Club Los Pinos.'
    }
  }

  const [, uid, slotStr, sig] = parts
  const slot = Number(slotStr)
  if (!uid || !Number.isInteger(slot) || slot <= 0) {
    return {
      valid: false,
      status: 'invalid',
      uid: '',
      message: 'El código QR del carnet está malformado.'
    }
  }

  const expectedSig = computeSignature(uid, slot)
  if (String(sig || '').toUpperCase() !== expectedSig) {
    return {
      valid: false,
      status: 'invalid',
      uid: '',
      message: 'Firma de seguridad inválida. Posible intento de falsificación de carnet.'
    }
  }

  const currentSlot = getCarnetQrSlot(nowMs)
  const driftSlots = Math.abs(currentSlot - slot)
  if (driftSlots > CARNET_QR_MAX_SLOT_DRIFT) {
    return {
      valid: false,
      status: 'expired',
      uid,
      slot,
      driftSlots,
      message:
        'QR vencido (posible captura de pantalla). Solicitá al socio que muestre el carnet en vivo desde la app.'
    }
  }

  return {
    valid: true,
    status: 'valid',
    uid,
    slot,
    driftSlots
  }
}

/**
 * Evalúa el semáforo de acceso en Portería combinando estado del socio y estado de cuenta corriente.
 */
export function evaluarAccesoPorteria(socio, deudaSummary) {
  if (!socio) {
    return {
      resultado: 'DENEGADO',
      titulo: 'SOCIO NO ENCONTRADO',
      detalle: 'No existe un socio registrado con ese identificador.'
    }
  }

  if (socio.estado === 'baja') {
    return {
      resultado: 'DENEGADO',
      titulo: 'ACCESO DENEGADO — SOCIO DADO DE BAJA',
      detalle: socio.motivoBaja ? `Motivo de baja: ${socio.motivoBaja}` : 'El socio figura dado de baja en el padrón.'
    }
  }

  if (socio.estado === 'rechazado') {
    return {
      resultado: 'DENEGADO',
      titulo: 'ACCESO DENEGADO — SOLICITUD RECHAZADA',
      detalle: socio.motivoRechazo || 'La solicitud de registro fue rechazada.'
    }
  }

  if (socio.estado !== 'activo' || !socio.codigo) {
    return {
      resultado: 'DENEGADO',
      titulo: 'ACCESO DENEGADO — PENDIENTE DE APROBACIÓN',
      detalle: 'El socio aún no fue aprobado ni tiene código de socio asignado.'
    }
  }

  if (deudaSummary?.estadoCuenta === 'en_mora') {
    return {
      resultado: 'EN_MORA',
      titulo: 'ACCESO RESTRINGIDO — EN MORA (3+ MESES)',
      detalle: 'Presenta deuda en mora de 3 o más meses. Derivar a Tesorería / Caja.'
    }
  }

  if (deudaSummary?.estadoCuenta === 'vencida') {
    return {
      resultado: 'AVISO_VENCIDA',
      titulo: 'ACCESO HABILITADO CON AVISO — DEUDA VENCIDA',
      detalle: 'Presenta cuotas vencidas (1–2 meses). Recordar regularizar en Tesorería.'
    }
  }

  return {
    resultado: 'HABILITADO',
    titulo:
      deudaSummary?.estadoCuenta === 'exento'
        ? 'ACCESO HABILITADO — COLABORADOR'
        : 'ACCESO HABILITADO — AL DÍA',
    detalle: 'Carnet vigente y cuenta corriente al día.'
  }
}
