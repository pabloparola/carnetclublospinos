import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { DEFAULT_TARIFAS_2026, getLocalDateString } from '@/modules/caja/utils/cuotasCalculator'
import { PERMISSIONS } from '@/services/auth/permissions'

const mockListSocios = vi.hoisted(() => vi.fn())
const mockListTarifas = vi.hoisted(() => vi.fn())
const mockListCuotasSocio = vi.hoisted(() => vi.fn())
const mockListPagadas = vi.hoisted(() => vi.fn())
const mockListAnulaciones = vi.hoisted(() => vi.fn())
const mockRegistrarPago = vi.hoisted(() => vi.fn())
const mockAnularPago = vi.hoisted(() => vi.fn())
const mockCan = vi.hoisted(() => vi.fn())
const mockRolesRef = vi.hoisted(() => ({ current: null }))
const mockProfileRef = vi.hoisted(() => ({ current: null }))

vi.mock('@/firebase', () => ({
  auth: { currentUser: { uid: 'cajero-1', email: 'cajero@lospinos.com', displayName: 'CAJERO DEMO' } },
  db: {}
}))

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' }
}))

vi.mock('@/stores/user/useUserAccess', () => ({
  useUserAccess: () => ({
    can: (...args) => mockCan(...args),
    roles: mockRolesRef.current,
    profile: mockProfileRef.current,
    loadUserAccess: vi.fn().mockResolvedValue({ roles: ['cajero'], activo: true })
  })
}))

vi.mock('@/modules/carnet/services/SocioService', () => ({
  SocioService: {
    list: (...args) => mockListSocios(...args)
  }
}))

vi.mock('@/modules/caja/services/TarifaService', () => ({
  TarifaService: {
    list: (...args) => mockListTarifas(...args),
    saveTarifa: vi.fn(),
    seedDefaultTarifas: vi.fn()
  }
}))

vi.mock('@/modules/caja/services/CuotaService', () => ({
  CuotaService: {
    listBySocioId: (...args) => mockListCuotasSocio(...args),
    listPagadas: (...args) => mockListPagadas(...args),
    listAnulaciones: (...args) => mockListAnulaciones(...args),
    generarCuotasSocio: vi.fn(),
    registrarPago: (...args) => mockRegistrarPago(...args),
    anularPago: (...args) => mockAnularPago(...args)
  }
}))

import CajaDashboard from '@/modules/caja/views/CajaDashboard.vue'

describe('CajaDashboard.vue (funcional)', () => {
  const todayStr = getLocalDateString()

  beforeEach(() => {
    vi.clearAllMocks()
    mockRolesRef.current = ref(['cajero'])
    mockProfileRef.current = ref({
      uid: 'cajero-1',
      mail: 'cajero@lospinos.com',
      nombre: 'CAJERO DEMO',
      roles: ['cajero']
    })
    mockCan.mockImplementation(
      (perm) => perm === PERMISSIONS.CUOTAS_MANAGE || perm === PERMISSIONS.CUOTAS_ANULAR_HOY
    )
    mockListTarifas.mockResolvedValue(DEFAULT_TARIFAS_2026)
    mockListSocios.mockResolvedValue([
      {
        id: 's1',
        apellido: 'PEREZ',
        nombre: 'JUAN',
        dni: '35111222',
        codigo: '1001',
        actividadId: 'RUGBY',
        nacimiento: '2015-03-01',
        estado: 'activo'
      },
      {
        id: 's2',
        apellido: 'COLAB',
        nombre: 'MARIA',
        dni: '30222333',
        codigo: '1002',
        actividadId: 'COLABORADOR',
        cobraCuota: false,
        estado: 'activo'
      }
    ])
    mockListCuotasSocio.mockResolvedValue([
      {
        id: 's1_2025-11',
        periodo: '2025-11',
        tarifaCodigo: 'RUGBY_INFANTIL',
        tarifaNombre: 'Infantil (Rugby)',
        montoOriginal: 10000,
        estado: 'pendiente'
      }
    ])
    mockListPagadas.mockResolvedValue([
      {
        id: 's1_2026-10',
        socioId: 's1',
        socioNombre: 'PEREZ, JUAN',
        socioCodigo: '1001',
        socioDni: '35111222',
        periodo: '2026-10',
        tarifaCodigo: 'RUGBY_INFANTIL',
        tarifaNombre: 'Infantil (Rugby)',
        montoOriginal: 15000,
        montoPagado: 15000,
        metodoPago: 'EFECTIVO',
        estado: 'pagada',
        fechaPago: '2026-01-10'
      },
      {
        id: 's1_2026-11',
        socioId: 's1',
        socioNombre: 'PEREZ, JUAN',
        socioCodigo: '1001',
        socioDni: '35111222',
        periodo: '2026-11',
        tarifaCodigo: 'RUGBY_INFANTIL',
        tarifaNombre: 'Infantil (Rugby)',
        montoOriginal: 15000,
        montoPagado: 13500,
        metodoPago: 'TARJETA_CREDITO',
        estado: 'pagada',
        fechaPago: todayStr
      }
    ])
    mockListAnulaciones.mockResolvedValue([
      {
        id: 'anul-1',
        cuotaId: 's1_2026-09',
        socioId: 's1',
        socioNombre: 'PEREZ, JUAN',
        socioCodigo: '1001',
        socioDni: '35111222',
        periodo: '2026-09',
        tarifaCodigo: 'RUGBY_INFANTIL',
        tarifaNombre: 'Infantil (Rugby)',
        montoOriginal: 15000,
        montoAnulado: 15000,
        metodoPago: 'EFECTIVO',
        fechaPagoOriginal: '2026-01-05',
        fechaAnulacion: todayStr,
        anuladoPorUid: 'admin-1',
        anuladoPorEmail: 'admin@lospinos.com',
        anuladoPorNombre: 'PABLO ADMIN',
        anuladoPorRol: 'admin',
        motivo: 'Error de carga'
      }
    ])
  })

  it('muestra cuota de año anterior actualizada por Regla de Oro y permite cobrarla', async () => {
    mockRegistrarPago.mockResolvedValue({
      id: 's1_2025-11',
      periodo: '2025-11',
      tarifaCodigo: 'RUGBY_INFANTIL',
      montoOriginal: 10000,
      montoPagado: 15000,
      estado: 'pagada',
      fechaPago: '2026-12-23'
    })

    const wrapper = mount(CajaDashboard)
    await flushPromises()

    const socioBtn = wrapper.findAll('button').find((b) => b.text().includes('PEREZ, JUAN'))
    await socioBtn.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('2025-11')
    expect(wrapper.text()).toContain('15.000')
    expect(wrapper.text()).toContain('Deuda a vencer')
    expect(wrapper.text()).toContain('Deuda vencida (1-2 meses)')
    expect(wrapper.text()).toContain('Deuda en mora (3+ meses)')

    const cobrarBtn = wrapper.findAll('button').find((b) => b.text().includes('Cobrar'))
    await cobrarBtn.trigger('click')
    await flushPromises()

    expect(mockRegistrarPago).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Pagada')
  })

  it('marca Colaborador como exento y bloquea edición de tarifas para cajero', async () => {
    const wrapper = mount(CajaDashboard)
    await flushPromises()

    const colabBtn = wrapper.findAll('button').find((b) => b.text().includes('COLAB, MARIA'))
    await colabBtn.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('exento de cuota')

    const tarifasTab = wrapper.findAll('button').find((b) => b.text().includes('Tarifas Vigentes'))
    await tarifasTab.trigger('click')
    await flushPromises()

    expect(wrapper.text()).not.toContain('Guardar tarifa')
  })

  it('muestra la planilla con totales sin sumar anulaciones y permite a cajero anular solo cobros de hoy', async () => {
    mockAnularPago.mockResolvedValue({
      cuotaRevertida: {
        id: 's1_2026-11',
        periodo: '2026-11',
        estado: 'pendiente',
        montoPagado: 0,
        fechaPago: ''
      },
      anulacion: {
        id: 'anul-2',
        cuotaId: 's1_2026-11',
        socioId: 's1',
        socioNombre: 'PEREZ, JUAN',
        periodo: '2026-11',
        tarifaNombre: 'Infantil (Rugby)',
        montoOriginal: 15000,
        montoAnulado: 13500,
        metodoPago: 'TARJETA_CREDITO',
        fechaPagoOriginal: todayStr,
        fechaAnulacion: todayStr,
        anuladoPorUid: 'cajero-1',
        anuladoPorEmail: 'cajero@lospinos.com',
        anuladoPorNombre: 'CAJERO DEMO',
        anuladoPorRol: 'cajero',
        motivo: 'Error de medio de pago'
      }
    })

    const wrapper = mount(CajaDashboard)
    await flushPromises()

    const planillaTab = wrapper.findAll('button').find((b) => b.text().includes('Planilla Imputada'))
    await planillaTab.trigger('click')
    await flushPromises()

    // Totales vigentes = 15.000 + 13.500 = 28.500 (la anulación de 15.000 NO suma)
    expect(wrapper.text()).toContain('Planilla de Cuotas Imputadas y Métodos de Pago')
    expect(wrapper.text()).toContain('Total Imputado')
    expect(wrapper.text()).toContain('28.500')
    expect(wrapper.text()).toContain('PABLO ADMIN')
    expect(wrapper.text()).toContain('Error de carga')
    expect(wrapper.text()).toContain('No suma ($0)')

    // Para cajero: 1 cobro de hoy tiene botón "Anular", el anterior muestra "Solo admin (> hoy)"
    const anularButtons = wrapper.findAll('button').filter((b) => b.text().trim() === 'Anular')
    expect(anularButtons).toHaveLength(1)
    expect(wrapper.text()).toContain('Solo admin (> hoy)')

    // Anular el cobro de hoy
    await anularButtons[0].trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Anular Cobranza de Cuota')

    await wrapper.find('textarea').setValue('Error de medio de pago')
    const confirmBtn = wrapper.findAll('button').find((b) => b.text().includes('Confirmar anulación'))
    await confirmBtn.trigger('click')
    await flushPromises()

    expect(mockAnularPago).toHaveBeenCalledTimes(1)
    expect(mockAnularPago.mock.calls[0][0]).toMatchObject({
      motivo: 'Error de medio de pago',
      operador: expect.objectContaining({ uid: 'cajero-1', nombre: 'CAJERO DEMO' })
    })
    // Tras anular 13.500, Total Imputado baja a 15.000 (1 cuota) y Ref. anulada acumula 28.500 (2 anulaciones)
    expect(wrapper.text()).toContain('CAJERO DEMO')
    expect(wrapper.text()).toContain('1 cuota(s) cobrada(s)')
    expect(wrapper.text()).toMatch(/Total Imputado.*15\.000/)
    expect(wrapper.text()).toMatch(/Anulaciones \(no suman\).*2.*Ref\. anulada:.*28\.500/)
  })

  it('permite al administrador anular recibos de cualquier fecha', async () => {
    mockRolesRef.current = ref(['admin'])
    mockProfileRef.current = ref({
      uid: 'admin-1',
      mail: 'admin@lospinos.com',
      nombre: 'PABLO ADMIN',
      roles: ['admin']
    })
    mockCan.mockReturnValue(true)

    const wrapper = mount(CajaDashboard)
    await flushPromises()

    const planillaTab = wrapper.findAll('button').find((b) => b.text().includes('Planilla Imputada'))
    await planillaTab.trigger('click')
    await flushPromises()

    const anularButtons = wrapper.findAll('button').filter((b) => b.text().trim() === 'Anular')
    expect(anularButtons).toHaveLength(2)
    expect(wrapper.text()).not.toContain('Solo admin (> hoy)')
  })
})
