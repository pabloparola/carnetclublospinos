import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const mockListSociosPorDeporte = vi.hoisted(() => vi.fn())
const mockActualizarCat = vi.hoisted(() => vi.fn())
const mockGetAsistencias = vi.hoisted(() => vi.fn())
const mockGuardarAsistencias = vi.hoisted(() => vi.fn())

vi.mock('@/firebase', () => ({
  auth: { currentUser: { uid: 'mgr-1' } },
  db: {}
}))

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' }
}))

vi.mock('@/stores/user/useUserAccess', () => ({
  useUserAccess: () => ({
    can: () => true,
    canManageSport: (dep) => dep === 'RUGBY',
    loadUserAccess: vi.fn().mockResolvedValue({ roles: ['manager'], deportesAsignados: ['RUGBY'] })
  })
}))

vi.mock('@/modules/manager/services/ManagerDeporteService', () => ({
  ManagerDeporteService: {
    listSociosPorDeporte: (...args) => mockListSociosPorDeporte(...args),
    actualizarCategoriaYHabilitacion: (...args) => mockActualizarCat(...args)
  }
}))

vi.mock('@/modules/manager/services/AsistenciaService', () => ({
  AsistenciaService: {
    getAsistenciasPorFecha: (...args) => mockGetAsistencias(...args),
    guardarAsistencias: (...args) => mockGuardarAsistencias(...args)
  }
}))

import ManagerDashboard from '@/modules/manager/views/ManagerDashboard.vue'

describe('ManagerDashboard.vue (funcional)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockListSociosPorDeporte.mockResolvedValue([
      {
        id: 's1',
        apellido: 'ALVAREZ',
        nombre: 'JUAN',
        dni: '45111222',
        codigo: '1001',
        actividadId: 'RUGBY',
        nacimiento: '2007-05-10',
        estado: 'activo',
        fotoAprobada: 'https://example.com/juan.jpg',
        categoria: 'M19',
        categoriasHabilitadas: ['M19']
      },
      {
        id: 's2',
        apellido: 'GOMEZ',
        nombre: 'LUCAS',
        dni: '45222333',
        codigo: '1002',
        actividadId: 'RUGBY',
        nacimiento: '2007-09-12',
        estado: 'activo',
        fotoAprobada: '',
        categoria: 'M19',
        categoriasHabilitadas: ['M19']
      }
    ])
    mockGetAsistencias.mockResolvedValue({ s1: true })
    mockGuardarAsistencias.mockResolvedValue({
      count: 2,
      fecha: '2026-12-23',
      categoria: 'M19',
      deporte: 'RUGBY'
    })
  })

  it('muestra la lista alfabética con fotoAprobada y guarda la asistencia en bloque', async () => {
    const wrapper = mount(ManagerDashboard)
    await flushPromises()

    expect(wrapper.text()).toContain('ALVAREZ, JUAN')
    expect(wrapper.text()).toContain('GOMEZ, LUCAS')
    expect(wrapper.find('img[src="https://example.com/juan.jpg"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Presentes: 1 / 2')

    const guardarBtn = wrapper.findAll('button').find((b) => b.text().includes('Guardar asistencia'))
    await guardarBtn.trigger('click')
    await flushPromises()

    expect(mockGuardarAsistencias).toHaveBeenCalledTimes(1)
    expect(mockGuardarAsistencias).toHaveBeenCalledWith(
      expect.objectContaining({
        deporte: 'RUGBY',
        categoria: 'M19',
        managerUid: 'mgr-1',
        registros: [
          { socioId: 's1', presente: true },
          { socioId: 's2', presente: false }
        ]
      })
    )
  })

  it('permite cambiar manualmente la categoría de un jugador (ej. M19 -> Plantel Superior)', async () => {
    mockActualizarCat.mockResolvedValue({
      id: 's1',
      apellido: 'ALVAREZ',
      nombre: 'JUAN',
      actividadId: 'RUGBY',
      nacimiento: '2007-05-10',
      estado: 'activo',
      categoria: 'Plantel Superior',
      categoriasHabilitadas: ['Plantel Superior']
    })

    const wrapper = mount(ManagerDashboard)
    await flushPromises()

    const catTab = wrapper.findAll('button').find((b) => b.text().includes('Categorías y Equipos'))
    await catTab.trigger('click')
    await flushPromises()

    const selects = wrapper.findAll('select')
    await selects[0].setValue('Plantel Superior')

    const saveBtns = wrapper.findAll('button').filter((b) => b.text().trim() === 'Guardar')
    await saveBtns[0].trigger('click')
    await flushPromises()

    expect(mockActualizarCat).toHaveBeenCalledWith(
      expect.objectContaining({ id: 's1' }),
      { categoria: 'Plantel Superior', habilitado: true }
    )
  })
})
