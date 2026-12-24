import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { DEFAULT_TARIFAS_2026, buildTarifasMap } from '@/modules/caja/utils/cuotasCalculator'
import { PERMISSIONS } from '@/services/auth/permissions'

const mockListSocios = vi.hoisted(() => vi.fn())
const mockListGrupos = vi.hoisted(() => vi.fn())
const mockSaveGrupo = vi.hoisted(() => vi.fn())
const mockDisolverGrupo = vi.hoisted(() => vi.fn())
const mockGetTarifasMap = vi.hoisted(() => vi.fn())

vi.mock('@/firebase', () => ({
  auth: { currentUser: { uid: 'cajero-1' } },
  db: {}
}))

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' }
}))

vi.mock('@/stores/user/useUserAccess', () => ({
  useUserAccess: () => ({
    can: (perm) =>
      [PERMISSIONS.CUOTAS_MANAGE, PERMISSIONS.GRUPOS_FAMILIARES_MANAGE].includes(perm),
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
    getTarifasMap: (...args) => mockGetTarifasMap(...args)
  }
}))

vi.mock('@/modules/admin/services/GrupoFamiliarService', () => ({
  GrupoFamiliarService: {
    list: (...args) => mockListGrupos(...args),
    saveGrupo: (...args) => mockSaveGrupo(...args),
    disolverGrupo: (...args) => mockDisolverGrupo(...args)
  }
}))

import AdminGruposFamiliares from '@/modules/admin/views/AdminGruposFamiliares.vue'

describe('AdminGruposFamiliares.vue (funcional)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetTarifasMap.mockResolvedValue(buildTarifasMap(DEFAULT_TARIFAS_2026))
    mockListGrupos.mockResolvedValue([
      {
        id: 'gf-existente',
        nombre: 'FAMILIA EXISTENTE',
        titularSocioId: 's-ocupado-tit',
        titularNombre: 'RUIZ, CARLOS',
        titularCodigo: '1005',
        asociadosIds: ['s-ocupado-asoc'],
        integrantesIds: ['s-ocupado-tit', 's-ocupado-asoc']
      }
    ])
    mockListSocios.mockResolvedValue([
      {
        id: 's-libre-1',
        apellido: 'PAROLA',
        nombre: 'PABLO',
        dni: '22387265',
        codigo: '1001',
        actividadId: 'ADHERENTE',
        planPago: 'EFECTIVO_TRANSFERENCIA',
        estado: 'activo',
        grupoFamiliarId: ''
      },
      {
        id: 's-libre-2',
        apellido: 'PAROLA',
        nombre: 'SOFIA',
        dni: '48111222',
        codigo: '1002',
        actividadId: 'HOCKEY',
        nacimiento: '2015-04-01',
        estado: 'activo',
        grupoFamiliarId: ''
      },
      {
        id: 's-ocupado-tit',
        apellido: 'RUIZ',
        nombre: 'CARLOS',
        dni: '30111222',
        codigo: '1005',
        actividadId: 'ADHERENTE',
        estado: 'activo',
        grupoFamiliarId: 'gf-existente',
        grupoFamiliarRol: 'titular'
      },
      {
        id: 's-ocupado-asoc',
        apellido: 'RUIZ',
        nombre: 'TOMAS',
        dni: '49111222',
        codigo: '1006',
        actividadId: 'RUGBY',
        estado: 'activo',
        grupoFamiliarId: 'gf-existente',
        grupoFamiliarRol: 'asociado'
      }
    ])
  })

  it('solo ofrece socios libres para titular/asociado, simula Base + adicionales y guarda el grupo familiar', async () => {
    mockSaveGrupo.mockResolvedValue({
      id: 'gf-nuevo',
      nombre: 'FAMILIA PAROLA',
      titularSocioId: 's-libre-1',
      integrantesIds: ['s-libre-1', 's-libre-2']
    })

    const wrapper = mount(AdminGruposFamiliares)
    await flushPromises()

    // El select de titular NO debe incluir a socios que ya están en gf-existente
    const titularSelect = wrapper.find('select')
    expect(titularSelect.text()).toContain('PAROLA, PABLO')
    expect(titularSelect.text()).not.toContain('RUIZ, TOMAS')
    expect(titularSelect.text()).not.toContain('RUIZ, CARLOS')

    // Seleccionar titular y asociar a Sofía (Hockey Infantil +$7.500)
    await titularSelect.setValue('s-libre-1')
    await flushPromises()

    const asociarBtn = wrapper.findAll('button').find((b) => b.text().includes('Asociar'))
    await asociarBtn.trigger('click')
    await flushPromises()

    // Debe calcular Base $91.000 + $7.500 = $98.500
    expect(wrapper.text()).toContain('98.500')

    const guardarBtn = wrapper.findAll('button').find((b) => b.text().includes('Guardar Grupo Familiar'))
    await guardarBtn.trigger('click')
    await flushPromises()

    expect(mockSaveGrupo).toHaveBeenCalledWith({
      id: null,
      nombre: '',
      titularSocioId: 's-libre-1',
      asociadosIds: ['s-libre-2']
    })
  })
})
