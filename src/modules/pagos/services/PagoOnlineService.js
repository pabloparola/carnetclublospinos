import { DEFAULT_PUBLIC_ORIGIN, normalizePhoneAR } from '@/modules/caja/utils/comprobanteUtils'
import { formatARS } from '@/modules/caja/utils/cuotasCalculator'

const API_BASE = '/api/pagos'

export function normalizeDniInput(raw) {
  return String(raw || '').replace(/\D+/g, '').trim()
}

export function buildPublicPagoUrl(dni, origin = null) {
  const base =
    origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : DEFAULT_PUBLIC_ORIGIN)
  const cleanOrigin = String(base).replace(/\/+$/, '')
  const cleanDni = normalizeDniInput(dni)
  if (!cleanDni) return `${cleanOrigin}/pagar`
  return `${cleanOrigin}/pagar/${encodeURIComponent(cleanDni)}`
}

export function buildWhatsAppPagoLink(socio, totalPendiente = 0, origin = null) {
  const url = buildPublicPagoUrl(socio?.dni, origin)
  const nombreCompleto = socio
    ? `${socio.nombre || ''} ${socio.apellido || ''}`.trim()
    : 'el socio'
  const lines = [
    '*Club Los Pinos — Pago de Cuotas Online*',
    `Link de pago para ${nombreCompleto}${socio?.codigo ? ` (N° ${socio.codigo})` : ''}:`,
    url
  ]
  if (Number(totalPendiente) > 0) {
    lines.push(`Saldo pendiente vigente: ${formatARS(totalPendiente)}`)
  }
  lines.push('Podés abonar una o más cuotas directamente desde el enlace, sin iniciar sesión.')
  const phone = normalizePhoneAR(socio?.telefono || '')
  const encoded = encodeURIComponent(lines.join('\n'))
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`
}

async function parseJsonResponse(res) {
  let body = null
  try {
    body = await res.json()
  } catch {
    body = null
  }
  if (!res.ok) {
    const err = new Error(body?.error || `Error al comunicarse con el servidor (HTTP ${res.status}).`)
    err.status = res.status
    err.code = body?.code || ''
    throw err
  }
  return body
}

export class PagoOnlineService {
  static async consultarDeudaPublicaPorDni(dni) {
    const clean = normalizeDniInput(dni)
    if (!clean) {
      throw new Error('Ingresá un DNI válido para consultar las cuotas pendientes.')
    }
    const res = await fetch(`${API_BASE}/publico/${encodeURIComponent(clean)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' }
    })
    return parseJsonResponse(res)
  }

  static async crearPreferenciaMercadoPago({ dni = '', cuotaIds = [], origen = 'PUBLICO', idToken = '' }) {
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    }
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`
    }
    const res = await fetch(`${API_BASE}/preference`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        dni: normalizeDniInput(dni),
        cuotaIds,
        origen
      })
    })
    return parseJsonResponse(res)
  }

  static async consultarIntentoPago(intentoId) {
    const clean = String(intentoId || '').trim()
    if (!clean) {
      throw new Error('Falta el código de intento de pago.')
    }
    const res = await fetch(`${API_BASE}/intento/${encodeURIComponent(clean)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' }
    })
    return parseJsonResponse(res)
  }
}
