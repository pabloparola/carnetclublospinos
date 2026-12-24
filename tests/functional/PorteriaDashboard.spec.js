import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const mockOnAuthStateChanged = vi.fn()
const mockValidarPorQr = vi.fn()
const mockValidarPorDocumentoOCodigo = vi.fn()
const mockRegistrarIngreso = vi.fn()
const mockListIngresosDelDia = vi.fn()

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' }
}))

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (...args) => mockOnAuthStateChanged(...args)
}))

vi.mock('@/firebase', () => ({
  auth: {
    currentUser: { uid: 'uid-portero', email: 'portero@lospinos.com', displayName: 'Portero Principal' }
  }
}))

vi.mock('@/stores/user/useUserAccess', () => ({
  useUserAccess: () => ({
    can: () => false,
    loadUserAccess: vi.fn().mockResolvedValue({ roles: ['portero'], activo: true })
  })
}))

vi.mock('@/modules/porteria/services/PorteriaService', () => ({
  PorteriaService: {
    validarPorQr: (...args) => mockValidarPorQr(...args),
    validarPorDocumentoOCodigo: (...args) => mockValidarPorDocumentoOCodigo(...args),
    registrarIngreso: (...args) => mockRegistrarIngreso(...args),
    listIngresosDelDia: (...args) => mockListIngresosDelDia(...args)
  }
}))

import PorteriaDashboard from '@/modules/porteria/views/PorteriaDashboard.vue'

describe('PorteriaDashboard.vue (funcional)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockListIngresosDelDia.mockResolvedValue([])
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb({ uid: 'uid-portero', email: 'portero@lospinos.com', displayName: 'Portero Principal' })
    })
  })

  it('valida socio por DNI/N° mostrando SOLO fotoAprobada y permite registrar el ingreso', async () => {
    mockValidarPorDocumentoOCodigo.mockResolvedValue({
      ok: true,
      metodoValidacion: 'DNI_MANUAL',
      socio: {
        id: 'soc-1',
        uid: 'uid-soc-1',
        nombre: 'PABLO',
        apellido: 'PAROLA',
        dni: '22387265',
        codigo: '50000',
        actividadId: 'RUGBY',
        categoriaDeportiva: 'Plantel Superior',
        foto: 'https://example.com/foto-pendiente.jpg',
        fotoAprobada: 'https://example.com/foto-aprobada.jpg',
        estado: 'activo'
      },
      deudaSummary: { estadoCuenta: 'al_dia', totalAdeudado: 0, deudaEnMora: 0, deudaVencida: 0, deudaAVencer: 0 },
      acceso: {
        resultado: 'HABILITADO',
        titulo: 'ACCESO HABILITADO — AL DÍA',
        detalle: 'Carnet vigente y cuenta corriente al día.'
      }
    })
    mockRegistrarIngreso.mockResolvedValue({
      id: 'acc-1',
      fecha: '2026-12-24',
      hora: '16:20:00',
      socioNombre: 'PAROLA, PABLO',
      socioCodigo: '50000',
      socioDni: '22387265',
      resultado: 'HABILITADO',
      metodoValidacion: 'DNI_MANUAL',
      porteroNombre: 'Portero Principal'
    })

    const wrapper = mount(PorteriaDashboard)
    await flushPromises()

    await wrapper.find('[data-testid="porteria-search-input"]').setValue('22387265')
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(mockValidarPorDocumentoOCodigo).toHaveBeenCalledWith('22387265')
    const photo = wrapper.find('[data-testid="porteria-approved-photo"]')
    expect(photo.exists()).toBe(true)
    expect(photo.attributes('src')).toBe('https://example.com/foto-aprobada.jpg')
    expect(wrapper.text()).toContain('ACCESO HABILITADO — AL DÍA')

    await wrapper.find('[data-testid="btn-registrar-ingreso"]').trigger('click')
    await flushPromises()

    expect(mockRegistrarIngreso).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Accesos registrados hoy (1)')
    expect(wrapper.text()).toContain('PAROLA, PABLO')
  })

  it('nunca muestra socio.foto si fotoAprobada está vacía y alerta cuando el socio está EN_MORA en grupo familiar', async () => {
    mockValidarPorDocumentoOCodigo.mockResolvedValue({
      ok: true,
      metodoValidacion: 'DNI_MANUAL',
      socio: {
        id: 'soc-2',
        uid: 'uid-soc-2',
        nombre: 'MATEO',
        apellido: 'GOMEZ',
        dni: '48111222',
        codigo: '1009',
        actividadId: 'HOCKEY',
        grupoFamiliarId: 'gf-1',
        esTitularGrupoFamiliar: false,
        foto: 'https://example.com/sin-aprobar.jpg',
        fotoAprobada: '',
        estado: 'activo'
      },
      deudaSummary: {
        estadoCuenta: 'en_mora',
        totalAdeudado: 120000,
        deudaEnMora: 91000,
        deudaVencida: 29000,
        deudaAVencer: 0
      },
      acceso: {
        resultado: 'EN_MORA',
        titulo: 'ACCESO RESTRINGIDO — EN MORA (3+ MESES)',
        detalle: 'Presenta deuda en mora de 3 o más meses.'
      }
    })

    const wrapper = mount(PorteriaDashboard)
    await flushPromises()

    await wrapper.find('[data-testid="porteria-search-input"]').setValue('1009')
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(wrapper.find('[data-testid="porteria-approved-photo"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="porteria-no-photo"]').text()).toContain('Sin foto aprobada')
    expect(wrapper.text()).toContain('Asociado Grupo Familiar')
    expect(wrapper.text()).toContain('ACCESO RESTRINGIDO — EN MORA')
    expect(wrapper.text()).toContain('91.000')
  })

  it('detecta QR vencido (posible captura de pantalla) cuando se ingresa o escanea un CLP1 expirado', async () => {
    mockValidarPorQr.mockResolvedValue({
      ok: false,
      metodoValidacion: 'QR_DINAMICO',
      qrCheck: { valid: false, status: 'expired' },
      socio: null,
      deudaSummary: null,
      acceso: {
        resultado: 'DENEGADO',
        titulo: 'QR VENCIDO — POSIBLE CAPTURA DE PANTALLA',
        detalle: 'Solicitá al socio que muestre el carnet en vivo desde la app.'
      }
    })

    const wrapper = mount(PorteriaDashboard)
    await flushPromises()

    await wrapper.find('[data-testid="porteria-search-input"]').setValue('CLP1|uid-x|1000|AABBCCDD')
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(mockValidarPorQr).toHaveBeenCalledWith('CLP1|uid-x|1000|AABBCCDD')
    expect(wrapper.text()).toContain('QR VENCIDO — POSIBLE CAPTURA DE PANTALLA')
  })
})
