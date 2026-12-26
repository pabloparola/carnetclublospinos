import { describe, it, expect } from 'vitest'
import {
  buildExternalReference,
  parseExternalReference,
  calcularMontoCuotaVigenteServer,
  validateFifoSelection,
  buildMercadoPagoPreferencePayload,
  evaluateWebhookPayment,
  createRateLimiter,
  sanitizeSecretInput,
  maskSecret,
  detectMpTokenMode,
  resolveEffectiveSecret
} from '../../functions/src/pagosCore.js'

describe('pagosCore (unitario servidor Mercado Pago)', () => {
  const tarifas = {
    RUGBY_INFANTIL: { codigo: 'RUGBY_INFANTIL', montoBase: 15000, montoAdicional: 0 },
    HOCKEY_CADETE: { codigo: 'HOCKEY_CADETE', montoBase: 22500, montoAdicional: 13500 },
    GRUPO_FAMILIAR: { codigo: 'GRUPO_FAMILIAR', montoBase: 91000, montoAdicional: 0 }
  }

  it('valida selección FIFO consecutiva (1 o más desde la más vieja) y rechaza salteadas o pagadas', () => {
    const cuotas = [
      { id: 'c-2026-02', periodo: '2026-02', estado: 'pagada' },
      { id: 'c-2026-03', periodo: '2026-03', estado: 'pendiente' },
      { id: 'c-2026-04', periodo: '2026-04', estado: 'pendiente' },
      { id: 'c-2026-05', periodo: '2026-05', estado: 'pendiente' }
    ]

    expect(validateFifoSelection(cuotas, ['c-2026-03']).valid).toBe(true)
    const two = validateFifoSelection(cuotas, ['c-2026-04', 'c-2026-03'])
    expect(two.valid).toBe(true)
    expect(two.selectedCuotas.map((c) => c.id)).toEqual(['c-2026-03', 'c-2026-04'])

    expect(validateFifoSelection(cuotas, ['c-2026-04'])).toMatchObject({ valid: false, code: 'SKIPPED' })
    expect(validateFifoSelection(cuotas, ['c-2026-03', 'c-2026-05'])).toMatchObject({ valid: false, code: 'SKIPPED' })
    expect(validateFifoSelection(cuotas, ['c-2026-02'])).toMatchObject({ valid: false, code: 'STALE' })
    expect(validateFifoSelection(cuotas, [])).toMatchObject({ valid: false, code: 'EMPTY' })
    expect(validateFifoSelection(cuotas, ['c-2026-03', 'c-2026-03'])).toMatchObject({ valid: false, code: 'DUPLICATE' })
  })

  it('calcula Regla de Oro al valor lista vigente sin descuento para individuales y Grupo Familiar', () => {
    const cuotaInd = {
      id: 'c1',
      estado: 'pendiente',
      tarifaCodigo: 'RUGBY_INFANTIL',
      montoOriginal: 10000
    }
    expect(calcularMontoCuotaVigenteServer(cuotaInd, tarifas)).toBe(15000)

    const cuotaFam = {
      id: 'c2',
      estado: 'pendiente',
      esGrupoFamiliar: true,
      tarifaCodigo: 'GRUPO_FAMILIAR',
      detalleGrupoFamiliar: [
        { socioId: 't1', tarifaCodigo: 'RUGBY_INFANTIL', adicional: 0 },
        { socioId: 'a1', tarifaCodigo: 'HOCKEY_CADETE', adicional: 10000 }
      ]
    }
    // 91.000 base vigente + 13.500 adicional vigente de HOCKEY_CADETE = 104.500
    expect(calcularMontoCuotaVigenteServer(cuotaFam, tarifas)).toBe(104500)
  })

  it('construye y parsea external_reference y payload Checkout Pro correctamente', () => {
    const ref = buildExternalReference('soc-99', 'int_123')
    expect(ref).toBe('clp1|soc-99|int_123')
    expect(parseExternalReference(ref)).toEqual({
      valid: true,
      socioId: 'soc-99',
      intentoId: 'int_123'
    })
    expect(parseExternalReference('invalid|ref')).toMatchObject({ valid: false })

    const payload = buildMercadoPagoPreferencePayload({
      intentoId: 'int_123',
      socio: { id: 'soc-99', codigo: '1099' },
      cuotasSeleccionadas: [
        { id: 'c1', periodo: '2026-03', tarifaNombre: 'Infantil (Rugby)', montoVigente: 15000 }
      ],
      montoTotal: 15000,
      backPath: '/pagar/48123456'
    })
    expect(payload.external_reference).toBe('clp1|soc-99|int_123')
    expect(payload.items).toHaveLength(1)
    expect(payload.items[0].unit_price).toBe(15000)
    expect(payload.back_urls.success).toContain('/pagar/48123456?intento=int_123&mp_status=approved')
    expect(payload.notification_url).toContain('/api/pagos/webhook')
  })

  it('evalúa webhook idempotente: aprueba, bloquea replay, detecta monto distinto y rechaza fallidos', () => {
    const intento = {
      intentoId: 'int_123',
      socioId: 'soc-99',
      montoTotal: 30000,
      estado: 'PENDIENTE'
    }
    const approvedPayment = {
      id: '999888',
      status: 'approved',
      transaction_amount: 30000,
      external_reference: 'clp1|soc-99|int_123'
    }

    expect(
      evaluateWebhookPayment({ payment: approvedPayment, intento, alreadyProcessed: false })
    ).toMatchObject({ action: 'APPROVE', paidAmount: 30000 })

    expect(
      evaluateWebhookPayment({ payment: approvedPayment, intento, alreadyProcessed: true })
    ).toMatchObject({ action: 'NOOP_REPLAY', httpStatus: 200 })

    expect(
      evaluateWebhookPayment({
        payment: { ...approvedPayment, transaction_amount: 100 },
        intento,
        alreadyProcessed: false
      })
    ).toMatchObject({ action: 'ERROR', reason: 'AMOUNT_MISMATCH' })

    expect(
      evaluateWebhookPayment({
        payment: { ...approvedPayment, status: 'rejected', status_detail: 'cc_rejected_other_reason' },
        intento,
        alreadyProcessed: false
      })
    ).toMatchObject({ action: 'REJECT' })
  })

  it('aplica rate-limiting por ventana deslizante y libera al expirar la ventana', () => {
    const limiter = createRateLimiter({ windowMs: 1000, maxRequests: 2 })
    expect(limiter('ip:1', 100).allowed).toBe(true)
    expect(limiter('ip:1', 200).allowed).toBe(true)
    const blocked = limiter('ip:1', 300)
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1)
    expect(limiter('ip:1', 1200).allowed).toBe(true)
  })

  it('sanitiza, enmascara y resuelve secretos priorizando panel web sobre Secret Manager', () => {
    expect(sanitizeSecretInput('  "APP_USR-1234567890-abcd"  ')).toBe('APP_USR-1234567890-abcd')
    expect(maskSecret('APP_USR-1234567890-abcd')).toBe('APP_USR-••••abcd')
    expect(maskSecret('short')).toBe('••••••••')
    expect(maskSecret('')).toBe('')

    expect(detectMpTokenMode('TEST-123')).toBe('SANDBOX')
    expect(detectMpTokenMode('APP_USR-123')).toBe('PRODUCCION')
    expect(detectMpTokenMode('')).toBe('SIN_CONFIGURAR')

    expect(resolveEffectiveSecret('web-tok', 'env-tok')).toEqual({ value: 'web-tok', fuente: 'web' })
    expect(resolveEffectiveSecret('', 'env-tok')).toEqual({ value: 'env-tok', fuente: 'secret_manager' })
    expect(resolveEffectiveSecret('', '')).toEqual({ value: '', fuente: 'ninguno' })
  })
})
