import { describe, it, expect } from 'vitest'
import {
  CARNET_QR_PREFIX,
  CARNET_QR_WINDOW_SECONDS,
  buildDynamicCarnetQr,
  validateDynamicCarnetQr,
  getCarnetQrSlot,
  getSecondsUntilNextQrRotation,
  evaluarAccesoPorteria
} from '@/modules/carnet/utils/carnetQr'

describe('carnetQr (unitario)', () => {
  const BASE_MS = Date.UTC(2026, 6, 15, 14, 30, 15) // 14:30:15 UTC

  it('genera payload CLP1|<uid>|<slot>|<sig8> y rota al cambiar de minuto', () => {
    const qr1 = buildDynamicCarnetQr('uid-socio-1', BASE_MS)
    const qrSameSlot = buildDynamicCarnetQr('uid-socio-1', BASE_MS + 20_000)
    const qrNextSlot = buildDynamicCarnetQr('uid-socio-1', BASE_MS + 60_000)

    expect(qr1.startsWith(`${CARNET_QR_PREFIX}|uid-socio-1|`)).toBe(true)
    expect(qr1.split('|')).toHaveLength(4)
    expect(qr1).toBe(qrSameSlot)
    expect(qrNextSlot).not.toBe(qr1)
    expect(getCarnetQrSlot(BASE_MS + 60_000)).toBe(getCarnetQrSlot(BASE_MS) + 1)
  })

  it('calcula segundos restantes hasta la próxima rotación entre 1 y 60', () => {
    expect(getSecondsUntilNextQrRotation(Date.UTC(2026, 6, 15, 14, 30, 0))).toBe(CARNET_QR_WINDOW_SECONDS)
    expect(getSecondsUntilNextQrRotation(Date.UTC(2026, 6, 15, 14, 30, 15))).toBe(45)
    expect(getSecondsUntilNextQrRotation(Date.UTC(2026, 6, 15, 14, 30, 59))).toBe(1)
  })

  it('acepta QR vigente en el slot actual y con tolerancia de ±1 slot', () => {
    const qr = buildDynamicCarnetQr('uid-socio-2', BASE_MS)
    expect(validateDynamicCarnetQr(qr, BASE_MS)).toMatchObject({
      valid: true,
      status: 'valid',
      uid: 'uid-socio-2',
      driftSlots: 0
    })
    expect(validateDynamicCarnetQr(qr, BASE_MS + 60_000)).toMatchObject({
      valid: true,
      status: 'valid',
      uid: 'uid-socio-2',
      driftSlots: 1
    })
    expect(validateDynamicCarnetQr(qr, BASE_MS - 60_000)).toMatchObject({
      valid: true,
      status: 'valid',
      uid: 'uid-socio-2',
      driftSlots: 1
    })
  })

  it('rechaza como expired un QR de más de 1 slot atrás (anti captura de pantalla)', () => {
    const qrViejo = buildDynamicCarnetQr('uid-socio-3', BASE_MS)
    const res = validateDynamicCarnetQr(qrViejo, BASE_MS + 120_000)
    expect(res.valid).toBe(false)
    expect(res.status).toBe('expired')
    expect(res.uid).toBe('uid-socio-3')
    expect(res.driftSlots).toBe(2)
  })

  it('rechaza como invalid firmas adulteradas, prefijos incorrectos o cadenas vacías', () => {
    const qr = buildDynamicCarnetQr('uid-socio-4', BASE_MS)
    const parts = qr.split('|')
    const tampered = `${parts[0]}|${parts[1]}|${parts[2]}|DEADBEEF`

    expect(validateDynamicCarnetQr(tampered, BASE_MS)).toMatchObject({
      valid: false,
      status: 'invalid'
    })
    expect(validateDynamicCarnetQr('uid-estatico-sin-formato', BASE_MS)).toMatchObject({
      valid: false,
      status: 'invalid'
    })
    expect(validateDynamicCarnetQr('', BASE_MS)).toMatchObject({
      valid: false,
      status: 'invalid'
    })
  })

  it('evalúa correctamente el semáforo de 4 estados en Portería', () => {
    expect(evaluarAccesoPorteria(null, null).resultado).toBe('DENEGADO')
    expect(
      evaluarAccesoPorteria({ estado: 'baja', codigo: '1001', motivoBaja: 'Renuncia' }, null).resultado
    ).toBe('DENEGADO')
    expect(
      evaluarAccesoPorteria({ estado: 'pendiente_aprobacion', codigo: '' }, null).resultado
    ).toBe('DENEGADO')
    expect(
      evaluarAccesoPorteria({ estado: 'activo', codigo: '1001' }, { estadoCuenta: 'en_mora' }).resultado
    ).toBe('EN_MORA')
    expect(
      evaluarAccesoPorteria({ estado: 'activo', codigo: '1001' }, { estadoCuenta: 'vencida' }).resultado
    ).toBe('AVISO_VENCIDA')
    expect(
      evaluarAccesoPorteria({ estado: 'activo', codigo: '1001' }, { estadoCuenta: 'al_dia' }).resultado
    ).toBe('HABILITADO')
    expect(
      evaluarAccesoPorteria({ estado: 'activo', codigo: '1002' }, { estadoCuenta: 'exento' })
    ).toMatchObject({
      resultado: 'HABILITADO',
      titulo: 'ACCESO HABILITADO — COLABORADOR'
    })
  })
})
