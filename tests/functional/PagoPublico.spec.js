import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const mockRoute = { params: {}, query: {} }
const mockReplace = vi.fn().mockResolvedValue()
const mockConsultarDeuda = vi.fn()
const mockCrearPreference = vi.fn()
const mockConsultarIntento = vi.fn()
const mockDownloadPdf = vi.fn().mockResolvedValue()

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' },
  useRoute: () => mockRoute,
  useRouter: () => ({ replace: (...args) => mockReplace(...args) })
}))

vi.mock('@/modules/pagos/services/PagoOnlineService', () => ({
  normalizeDniInput: (raw) => String(raw || '').replace(/\D+/g, '').trim(),
  PagoOnlineService: {
    consultarDeudaPublicaPorDni: (...args) => mockConsultarDeuda(...args),
    crearPreferenciaMercadoPago: (...args) => mockCrearPreference(...args),
    consultarIntentoPago: (...args) => mockConsultarIntento(...args)
  }
}))

vi.mock('@/modules/caja/utils/comprobantePdf', () => ({
  downloadComprobantePdf: (...args) => mockDownloadPdf(...args)
}))

import PagoPublico from '@/modules/pagos/views/PagoPublico.vue'

describe('PagoPublico.vue (funcional /pagar/:dni)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRoute.params = {}
    mockRoute.query = {}
  })

  it('carga cuotas por DNI de menor asociado a Grupo Familiar, selecciona múltiples FIFO y crea preference sin importes', async () => {
    mockRoute.params = { dni: '48123456' }
    mockConsultarDeuda.mockResolvedValue({
      ok: true,
      mpHabilitado: true,
      socio: {
        nombre: 'MATEO',
        apellido: 'GOMEZ',
        codigo: '1015',
        dni: '48123456',
        actividadId: 'RUGBY',
        esGrupoFamiliar: true,
        consultadoComoAsociado: true,
        titularNombre: 'GOMEZ, CARLOS'
      },
      cuotasPendientes: [
        { id: 'c-03', periodo: '2026-03', tarifaNombre: 'Grupo Familiar', montoOriginal: 91000, montoVigente: 91000 },
        { id: 'c-04', periodo: '2026-04', tarifaNombre: 'Grupo Familiar', montoOriginal: 91000, montoVigente: 91000 },
        { id: 'c-05', periodo: '2026-05', tarifaNombre: 'Grupo Familiar', montoOriginal: 91000, montoVigente: 91000 }
      ],
      totalPendiente: 273000
    })
    mockCrearPreference.mockResolvedValue({
      ok: true,
      intentoId: 'int_1',
      initPoint: 'https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=123'
    })

    const assignSpy = vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      assign: vi.fn()
    })

    const wrapper = mount(PagoPublico)
    await flushPromises()

    expect(mockConsultarDeuda).toHaveBeenCalledWith('48123456')
    expect(wrapper.text()).toContain('GOMEZ, MATEO')
    expect(wrapper.text()).toContain('titular GOMEZ, CARLOS')
    expect(wrapper.find('[data-testid="pago-publico-total"]').text()).toContain('91.000')

    // Seleccionar hasta la 2da cuota (FIFO 0..1 -> 2 cuotas)
    await wrapper.find('[data-testid="cuota-item-c-04"]').trigger('click')
    expect(wrapper.find('[data-testid="pago-publico-total"]').text()).toContain('182.000')

    await wrapper.find('[data-testid="btn-pagar-mp"]').trigger('click')
    await flushPromises()

    expect(mockCrearPreference).toHaveBeenCalledWith({
      dni: '48123456',
      cuotaIds: ['c-03', 'c-04'],
      origen: 'PUBLICO'
    })
    assignSpy.mockRestore()
  })

  it('deshabilita botón Pagar y muestra aviso cuando Mercado Pago no está configurado aún', async () => {
    mockRoute.params = { dni: '35111222' }
    mockConsultarDeuda.mockResolvedValue({
      ok: true,
      mpHabilitado: false,
      socio: { nombre: 'ANA', apellido: 'LOPEZ', codigo: '1002', dni: '35111222', esGrupoFamiliar: false },
      cuotasPendientes: [
        { id: 'c-1', periodo: '2026-04', tarifaNombre: 'Infantil (Hockey)', montoOriginal: 20500, montoVigente: 20500 }
      ],
      totalPendiente: 20500
    })

    const wrapper = mount(PagoPublico)
    await flushPromises()

    expect(wrapper.find('[data-testid="mp-no-configurado-banner"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="btn-pagar-mp"]').attributes('disabled')).toBeDefined()
  })

  it('muestra estado APROBADO al volver del checkout y permite descargar el comprobante PDF', async () => {
    mockRoute.params = { dni: '35111222' }
    mockRoute.query = { intento: 'int_ok_1' }
    mockConsultarDeuda.mockResolvedValue({
      ok: true,
      mpHabilitado: true,
      socio: { nombre: 'ANA', apellido: 'LOPEZ', codigo: '1002', dni: '35111222', esGrupoFamiliar: false },
      cuotasPendientes: [],
      totalPendiente: 0
    })
    mockConsultarIntento.mockResolvedValue({
      ok: true,
      intento: {
        intentoId: 'int_ok_1',
        estado: 'APROBADO',
        montoTotal: 20500,
        mpPaymentId: '777888999'
      },
      comprobantes: [
        {
          codigo: 'CLP-2026-ABCD1234EFGH',
          numeroRecibo: 'REC-000042',
          periodo: '2026-04',
          montoPagado: 20500
        }
      ]
    })

    const wrapper = mount(PagoPublico)
    await flushPromises()

    expect(wrapper.find('[data-testid="pago-intento-banner"]').text()).toContain('Pago acreditado correctamente')
    expect(wrapper.text()).toContain('REC-000042')

    await wrapper.find('[data-testid="btn-download-comprobante-pdf"]').trigger('click')
    await flushPromises()

    expect(mockDownloadPdf).toHaveBeenCalledTimes(1)
  })
})
