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
const mockListByPeriodo = vi.hoisted(() => vi.fn())
const mockListFacturaciones = vi.hoisted(() => vi.fn())
const mockCambiarPlanPago = vi.hoisted(() => vi.fn())
const mockGenerarFacturacionMasiva = vi.hoisted(() => vi.fn())
const mockRegistrarPago = vi.hoisted(() => vi.fn())
const mockAjustarCuota = vi.hoisted(() => vi.fn())
const mockAnularPago = vi.hoisted(() => vi.fn())
const mockSendComprobanteEmail = vi.hoisted(() => vi.fn())
const mockDownloadComprobantePdf = vi.hoisted(() => vi.fn())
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
    listByPeriodo: (...args) => mockListByPeriodo(...args),
    listFacturaciones: (...args) => mockListFacturaciones(...args),
    cambiarPlanPagoSocio: (...args) => mockCambiarPlanPago(...args),
    generarFacturacionMasiva: (...args) => mockGenerarFacturacionMasiva(...args),
    generarCuotasSocio: vi.fn(),
    registrarPago: (...args) => mockRegistrarPago(...args),
    ajustarCuota: (...args) => mockAjustarCuota(...args),
    anularPago: (...args) => mockAnularPago(...args)
  }
}))

vi.mock('@/services/mail/MailService', () => ({
  MailService: {
    sendComprobantePagoEmail: (...args) => mockSendComprobanteEmail(...args)
  }
}))

vi.mock('@/modules/caja/utils/comprobantePdf', () => ({
  downloadComprobantePdf: (...args) => mockDownloadComprobantePdf(...args)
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
        mail: 'juan.perez@ejemplo.com',
        telefono: '11 5555-4444',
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
      },
      {
        id: 's1_2026-02',
        periodo: '2026-02',
        tarifaCodigo: 'RUGBY_INFANTIL',
        tarifaNombre: 'Infantil (Rugby)',
        montoOriginal: 15000,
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
    mockListByPeriodo.mockResolvedValue([])
    mockListFacturaciones.mockResolvedValue([])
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

  it('impone cobro FIFO (más vieja primero), cobra con Regla de Oro y emite comprobante PDF/Mail/WhatsApp', async () => {
    const compEmitido = {
      codigo: 'CLP-2026-TEST12345678',
      numeroRecibo: 'REC-000001',
      cuotaId: 's1_2025-11',
      socioId: 's1',
      socioNombre: 'PEREZ, JUAN',
      socioCodigo: '1001',
      socioDni: '35111222',
      socioMail: 'juan.perez@ejemplo.com',
      socioTelefono: '11 5555-4444',
      periodo: '2025-11',
      tarifaCodigo: 'RUGBY_INFANTIL',
      tarifaNombre: 'Infantil (Rugby)',
      montoOriginal: 10000,
      montoPagado: 15000,
      metodoPago: 'EFECTIVO',
      fechaPago: todayStr,
      estado: 'vigente'
    }
    mockRegistrarPago.mockResolvedValue({
      id: 's1_2025-11',
      periodo: '2025-11',
      tarifaCodigo: 'RUGBY_INFANTIL',
      montoOriginal: 10000,
      montoPagado: 15000,
      metodoPago: 'EFECTIVO',
      estado: 'pagada',
      fechaPago: todayStr,
      comprobanteCodigo: compEmitido.codigo,
      numeroRecibo: compEmitido.numeroRecibo,
      comprobante: compEmitido
    })
    mockDownloadComprobantePdf.mockResolvedValue('comprobante-REC-000001-2025-11.pdf')
    mockSendComprobanteEmail.mockResolvedValue({ id: 'mail-1', skipped: false })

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

    // Regla FIFO: solo 2025-11 tiene botón Cobrar; 2026-02 queda bloqueada
    const cobrarBtns = wrapper.findAll('button').filter((b) => b.text().includes('Cobrar'))
    expect(cobrarBtns).toHaveLength(1)
    expect(wrapper.text()).toContain('Abonar primero 2025-11')

    await cobrarBtns[0].trigger('click')
    await flushPromises()

    // Debe abrir el modal de confirmación con todos los datos antes de imputar el cobro
    expect(mockRegistrarPago).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Confirmar Cobranza de Cuota')
    expect(wrapper.text()).toContain('PEREZ, JUAN')
    expect(wrapper.text()).toContain('35111222')
    expect(wrapper.text()).toContain('Total a recibir')
    expect(wrapper.text()).toContain('Actualizado a tarifa vigente (Regla de Oro)')

    const confirmarCobroBtn = wrapper.findAll('button').find((b) => b.text().includes('Confirmar cobro'))
    await confirmarCobroBtn.trigger('click')
    await flushPromises()

    expect(mockRegistrarPago).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Pagada')
    expect(wrapper.text()).toContain('Comprobante Oficial REC-000001')
    expect(wrapper.text()).toContain('CLP-2026-TEST12345678')

    // Descargar PDF y Enviar por Mail desde el modal del comprobante
    const pdfBtn = wrapper.findAll('button').find((b) => b.text().includes('Descargar PDF'))
    await pdfBtn.trigger('click')
    await flushPromises()
    expect(mockDownloadComprobantePdf).toHaveBeenCalledTimes(1)

    const mailBtn = wrapper.findAll('button').find((b) => b.text().includes('Enviar por Mail'))
    await mailBtn.trigger('click')
    await flushPromises()
    expect(mockSendComprobanteEmail).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Enviar WhatsApp')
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

  it('permite ajustar cuota más antigua (FIFO) con modal y motivo obligatorio, sin emitir comprobante y sin sumar a caja', async () => {
    mockAjustarCuota.mockResolvedValue({
      cuotaAjustada: {
        id: 's1_2025-11',
        socioId: 's1',
        socioNombre: 'PEREZ, JUAN',
        socioCodigo: '1001',
        socioDni: '35111222',
        periodo: '2025-11',
        tarifaCodigo: 'RUGBY_INFANTIL',
        tarifaNombre: 'Infantil (Rugby)',
        montoOriginal: 10000,
        montoPagado: 0,
        montoCondonado: 15000,
        estado: 'ajustada',
        metodoPago: 'AJUSTE',
        fechaPago: todayStr,
        fechaAjuste: todayStr,
        motivoAjuste: 'Socio accidentado en recuperación médica',
        ajustadoPorUid: 'cajero-1',
        ajustadoPorEmail: 'cajero@lospinos.com',
        ajustadoPorNombre: 'CAJERO DEMO',
        ajustadoPorRol: 'cajero'
      },
      ajuste: { id: 'aj-1' }
    })

    const wrapper = mount(CajaDashboard)
    await flushPromises()

    const socioBtn = wrapper.findAll('button').find((b) => b.text().includes('PEREZ, JUAN'))
    await socioBtn.trigger('click')
    await flushPromises()

    // Solo la cuota más antigua (2025-11) muestra Ajustar ($0)
    const ajustarBtns = wrapper.findAll('button').filter((b) => b.text().includes('Ajustar ($0)'))
    expect(ajustarBtns).toHaveLength(1)

    await ajustarBtns[0].trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Confirmar Ajuste de Cuota (Excepción)')
    expect(wrapper.text()).toContain('no emitirá comprobante')

    // Botón confirmar deshabilitado con motivo vacío o corto
    const confirmAjusteBtn = wrapper.findAll('button').find((b) => b.text().includes('Confirmar ajuste'))
    expect(confirmAjusteBtn.attributes('disabled')).toBeDefined()

    await wrapper.find('textarea').setValue('Socio accidentado en recuperación médica')
    await flushPromises()
    expect(confirmAjusteBtn.attributes('disabled')).toBeUndefined()

    await confirmAjusteBtn.trigger('click')
    await flushPromises()

    expect(mockAjustarCuota).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Ajustada ($0)')
    expect(wrapper.text()).not.toContain('Comprobante Oficial')

    // Verificar en Planilla Imputada: aparece tipo AJUSTE con motivo y SIN sumar al Total Imputado (sigue en 28.500)
    const { cuotaAjustada } = await mockAjustarCuota.mock.results[0].value
    const prevPagadas = await mockListPagadas.mock.results[0].value
    mockListPagadas.mockResolvedValueOnce([cuotaAjustada, ...prevPagadas])

    const planillaTab = wrapper.findAll('button').find((b) => b.text().includes('Planilla Imputada'))
    await planillaTab.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Ajustes (no suman)')
    expect(wrapper.text()).toContain('Ajuste • No suma ($0)')
    expect(wrapper.text()).toContain('Socio accidentado en recuperación médica')
    expect(wrapper.text()).toMatch(/Total Imputado.*28\.500/)
  })

  it('permite cambiar el plan de pago del socio migrando cuotas impagas y ejecutar facturación masiva mensual', async () => {
    mockCambiarPlanPago.mockResolvedValue({
      socioActualizado: {
        id: 's1',
        apellido: 'PEREZ',
        nombre: 'JUAN',
        dni: '35111222',
        codigo: '1001',
        actividadId: 'RUGBY',
        nacimiento: '2015-03-01',
        planPago: 'TARJETA_CREDITO',
        estado: 'activo'
      },
      cuotasActualizadas: [
        {
          id: 's1_2025-11',
          periodo: '2025-11',
          tarifaCodigo: 'RUGBY_INFANTIL',
          tarifaNombre: 'Infantil (Rugby)',
          montoOriginal: 13500,
          metodoPago: 'TARJETA_CREDITO',
          estado: 'pendiente'
        }
      ],
      cantidadActualizadas: 1
    })
    mockGenerarFacturacionMasiva.mockResolvedValue({
      periodo: '2026-05',
      createdCount: 1,
      skippedCount: 1,
      totalMontoProyectado: 13500,
      facturacion: { id: 'f-1' }
    })

    const wrapper = mount(CajaDashboard)
    await flushPromises()

    // 1. Cambiar plan de pago de s1 a Tarjeta de Crédito
    const socioBtn = wrapper.findAll('button').find((b) => b.text().includes('PEREZ, JUAN'))
    await socioBtn.trigger('click')
    await flushPromises()

    const planSelect = wrapper.findAll('select')[0]
    await planSelect.setValue('TARJETA_CREDITO')
    await flushPromises()

    const cambiarPlanBtn = wrapper.findAll('button').find((b) => b.text().includes('Cambiar plan y migrar impagas'))
    await cambiarPlanBtn.trigger('click')
    await flushPromises()

    expect(mockCambiarPlanPago).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Se actualizaron 1 cuota(s) impaga(s) al nuevo plan')

    // 2. Ir a pestaña Facturación Masiva, elegir Mayo y confirmar emisión
    const factTab = wrapper.findAll('button').find((b) => b.text().includes('Facturación Masiva'))
    await factTab.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Facturación Masiva Mensual')
    const mesSelect = wrapper.findAll('select').find((s) => s.text().includes('Mayo'))
    await mesSelect.setValue('05')
    await flushPromises()

    const emitirBtn = wrapper.findAll('button').find((b) => b.text().includes('Emitir 1 cuota(s)'))
    await emitirBtn.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Confirmar Facturación Masiva')
    const confirmEmitBtn = wrapper.findAll('button').find((b) => b.text().includes('Confirmar y emitir'))
    await confirmEmitBtn.trigger('click')
    await flushPromises()

    expect(mockGenerarFacturacionMasiva).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Facturación masiva 2026-05 completada: 1 cuota(s) emitida(s)')
  })
})
