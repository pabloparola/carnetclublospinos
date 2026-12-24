import { describe, it, expect } from 'vitest'
import {
  buildVerificacionUrl,
  buildWhatsAppReceiptUrl,
  extractCodigoFromScan,
  formatNumeroRecibo,
  generateComprobanteCodigo,
  normalizePhoneAR
} from '@/modules/caja/utils/comprobanteUtils'

describe('comprobanteUtils (código QR, recibo y WhatsApp AR)', () => {
  it('genera códigos únicos CLP-YYYY-XXXXXXXXXXXX sin caracteres ambiguos y formatea números de recibo', () => {
    const code = generateComprobanteCodigo(2026)
    expect(code).toMatch(/^CLP-2026-[A-HJ-NP-Z2-9]{12}$/)
    expect(formatNumeroRecibo(1)).toBe('REC-000001')
    expect(formatNumeroRecibo(145)).toBe('REC-000145')
  })

  it('extrae el código de verificación tanto desde URL completa del QR como desde código directo', () => {
    const url = buildVerificacionUrl('CLP-2026-K7M9P2X4B8Q3', 'https://carnet-club-los-pinos.web.app')
    expect(url).toBe('https://carnet-club-los-pinos.web.app/verificar/CLP-2026-K7M9P2X4B8Q3')
    expect(extractCodigoFromScan(url)).toBe('CLP-2026-K7M9P2X4B8Q3')
    expect(extractCodigoFromScan('  clp-2026-k7m9p2x4b8q3  ')).toBe('CLP-2026-K7M9P2X4B8Q3')
    expect(extractCodigoFromScan('')).toBe('')
  })

  it('normaliza teléfonos argentinos y arma el enlace wa.me con detalle del comprobante', () => {
    expect(normalizePhoneAR('11 5555-4444')).toBe('5491155554444')
    expect(normalizePhoneAR('011 15-5555-4444')).toBe('5491155554444')
    expect(normalizePhoneAR('+54 9 11 5555 4444')).toBe('5491155554444')
    expect(normalizePhoneAR('123')).toBe('')

    const comp = {
      codigo: 'CLP-2026-K7M9P2X4B8Q3',
      numeroRecibo: 'REC-000007',
      socioNombre: 'PEREZ, JUAN',
      socioCodigo: '1001',
      periodo: '2026-12',
      tarifaNombre: 'Infantil (Rugby)',
      montoPagado: 15000,
      metodoPago: 'EFECTIVO',
      fechaPago: '2026-12-24'
    }

    const withPhone = buildWhatsAppReceiptUrl(comp, '11 5555-4444', 'https://carnet-club-los-pinos.web.app')
    expect(withPhone).toContain('https://wa.me/5491155554444?text=')
    expect(decodeURIComponent(withPhone)).toContain('REC-000007')
    expect(decodeURIComponent(withPhone)).toContain('CLP-2026-K7M9P2X4B8Q3')

    const noPhone = buildWhatsAppReceiptUrl(comp, '', 'https://carnet-club-los-pinos.web.app')
    expect(noPhone.startsWith('https://wa.me/?text=')).toBe(true)
  })
})
