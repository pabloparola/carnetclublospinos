import { formatARS, getMetodoPagoLabel } from './cuotasCalculator'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // Sin 0, O, 1, I para evitar confusión manual

export const DEFAULT_PUBLIC_ORIGIN = 'https://carnet-club-los-pinos.web.app'

/**
 * Genera un código criptográfico único no predecible para un comprobante.
 * Ej.: CLP-2026-K7M9P2X4B8Q3
 */
export function generateComprobanteCodigo(anio = new Date().getFullYear(), randomBytes = null) {
  const length = 12
  let bytes = randomBytes
  if (!bytes) {
    bytes = new Uint8Array(length)
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
      globalThis.crypto.getRandomValues(bytes)
    } else {
      for (let i = 0; i < length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256)
      }
    }
  }
  let token = ''
  for (let i = 0; i < length; i += 1) {
    token += ALPHABET[bytes[i] % ALPHABET.length]
  }
  return `CLP-${anio}-${token}`
}

export function formatNumeroRecibo(seq) {
  const num = Math.max(1, Number(seq) || 1)
  return `REC-${String(num).padStart(6, '0')}`
}

export function buildVerificacionUrl(codigo, origin = null) {
  const base =
    origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : DEFAULT_PUBLIC_ORIGIN)
  const cleanOrigin = String(base).replace(/\/+$/, '')
  const cleanCode = encodeURIComponent(String(codigo || '').trim().toUpperCase())
  return `${cleanOrigin}/verificar/${cleanCode}`
}

/**
 * Extrae el código de comprobante desde un texto escaneado por QR (URL completa o código directo).
 */
export function extractCodigoFromScan(rawText) {
  const clean = String(rawText || '').trim()
  if (!clean) return ''
  const urlMatch = clean.match(/\/verificar\/([A-Za-z0-9_-]+)/i)
  if (urlMatch && urlMatch[1]) {
    return decodeURIComponent(urlMatch[1]).trim().toUpperCase()
  }
  return clean.toUpperCase()
}

/**
 * Normaliza un teléfono argentino al formato internacional WhatsApp (ej. 5491155554444).
 * Devuelve '' si no hay dígitos suficientes.
 */
export function normalizePhoneAR(phone) {
  const digits = String(phone || '').replace(/\D+/g, '')
  if (digits.length < 8) return ''
  if (digits.startsWith('549') && digits.length >= 12) return digits
  if (digits.startsWith('54') && digits.length >= 11) {
    const rest = digits.slice(2).replace(/^0+/, '')
    return `549${rest}`
  }
  let local = digits.replace(/^0+/, '')
  // Quitar prefijo '15' tras código de área de 2, 3 o 4 dígitos si corresponde
  if (local.length >= 12 && local.startsWith('1115')) {
    local = `11${local.slice(4)}`
  }
  return `549${local}`
}

export function buildComprobanteShareText(comprobante, origin = null) {
  const verifyUrl = buildVerificacionUrl(comprobante.codigo, origin)
  const lines = [
    '*Club Los Pinos — Comprobante de Pago*',
    `Recibo: ${comprobante.numeroRecibo || '—'}`,
    `Socio: ${comprobante.socioNombre || '—'} (N° ${comprobante.socioCodigo || '—'})`,
    `Período: ${comprobante.periodo || '—'} — ${comprobante.tarifaNombre || comprobante.tarifaCodigo || ''}`,
    `Importe abonado: ${formatARS(comprobante.montoPagado)}`,
    `Método de pago: ${getMetodoPagoLabel(comprobante.metodoPago)}`,
    `Fecha de pago: ${comprobante.fechaPago || '—'}`,
    `Código de verificación: ${comprobante.codigo || '—'}`,
    `Verificación (tesorería): ${verifyUrl}`
  ]
  return lines.join('\n')
}

export function buildWhatsAppReceiptUrl(comprobante, socioTelefono = '', origin = null) {
  const phone = normalizePhoneAR(socioTelefono || comprobante?.socioTelefono || '')
  const text = encodeURIComponent(buildComprobanteShareText(comprobante, origin))
  if (phone) {
    return `https://wa.me/${phone}?text=${text}`
  }
  return `https://wa.me/?text=${text}`
}
