import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const mockVerifyByCodigo = vi.hoisted(() => vi.fn())
const mockDownloadPdf = vi.hoisted(() => vi.fn())
const mockRoute = vi.hoisted(() => ({ params: {} }))
const mockReplace = vi.hoisted(() => vi.fn().mockResolvedValue())

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' },
  useRoute: () => mockRoute,
  useRouter: () => ({ replace: mockReplace })
}))

vi.mock('@/modules/caja/services/ComprobanteService', () => ({
  ComprobanteService: {
    verifyByCodigo: (...args) => mockVerifyByCodigo(...args)
  }
}))

vi.mock('@/modules/caja/utils/comprobantePdf', () => ({
  downloadComprobantePdf: (...args) => mockDownloadPdf(...args)
}))

import VerificarComprobante from '@/modules/caja/views/VerificarComprobante.vue'

describe('VerificarComprobante.vue (programa verificador QR)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRoute.params = {}
  })

  it('verifica automáticamente desde URL y muestra COMPROBANTE VÁLIDO con datos reales', async () => {
    mockRoute.params = { codigo: 'CLP-2026-VAL123456789' }
    mockVerifyByCodigo.mockResolvedValue({
      found: true,
      status: 'valido',
      codigo: 'CLP-2026-VAL123456789',
      comprobante: {
        codigo: 'CLP-2026-VAL123456789',
        numeroRecibo: 'REC-000012',
        socioNombre: 'PEREZ, JUAN',
        socioCodigo: '1001',
        socioDni: '35111222',
        periodo: '2026-12',
        tarifaNombre: 'Infantil (Rugby)',
        montoPagado: 15000,
        metodoPago: 'EFECTIVO',
        fechaPago: '2026-12-24',
        cajeroNombre: 'CAJERO DEMO',
        estado: 'vigente'
      }
    })

    const wrapper = mount(VerificarComprobante)
    await flushPromises()

    expect(mockVerifyByCodigo).toHaveBeenCalledWith('CLP-2026-VAL123456789')
    expect(wrapper.text()).toContain('COMPROBANTE VÁLIDO')
    expect(wrapper.text()).toContain('REC-000012')
    expect(wrapper.text()).toContain('PEREZ, JUAN')
    expect(wrapper.text()).toContain('15.000')
  })

  it('alerta COMPROBANTE ANULADO cuando el cobro fue revertido', async () => {
    mockVerifyByCodigo.mockResolvedValue({
      found: true,
      status: 'anulado',
      codigo: 'CLP-2026-ANU123456789',
      comprobante: {
        codigo: 'CLP-2026-ANU123456789',
        numeroRecibo: 'REC-000013',
        socioNombre: 'GOMEZ, ANA',
        periodo: '2026-11',
        montoPagado: 20500,
        metodoPago: 'TRANSFERENCIA',
        fechaPago: '2026-12-20',
        estado: 'anulado',
        anuladoFecha: '2026-12-24',
        anuladoPorNombre: 'PABLO ADMIN',
        anuladoMotivo: 'Cobro duplicado'
      }
    })

    const wrapper = mount(VerificarComprobante)
    await flushPromises()

    await wrapper.find('input').setValue('CLP-2026-ANU123456789')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('COMPROBANTE ANULADO — SIN VALIDEZ')
    expect(wrapper.text()).toContain('PABLO ADMIN')
    expect(wrapper.text()).toContain('Cobro duplicado')
  })

  it('muestra alerta antifraude cuando el código no existe en Firestore', async () => {
    mockVerifyByCodigo.mockResolvedValue({
      found: false,
      status: 'not_found',
      codigo: 'CLP-2026-FAKE00000000',
      comprobante: null
    })

    const wrapper = mount(VerificarComprobante)
    await flushPromises()

    await wrapper.find('input').setValue('CLP-2026-FAKE00000000')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('COMPROBANTE INVÁLIDO O INEXISTENTE')
    expect(wrapper.text()).toContain('CLP-2026-FAKE00000000')
  })
})
