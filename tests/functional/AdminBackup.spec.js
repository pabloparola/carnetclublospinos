import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { buildBackupPayload } from '@/modules/admin/utils/backupSerializer'

const mockExportBackup = vi.hoisted(() => vi.fn())
const mockRestoreBackup = vi.hoisted(() => vi.fn())

vi.mock('@/firebase', () => ({
  auth: { currentUser: { uid: 'admin-1', email: 'admin@lospinos.com', displayName: 'PABLO ADMIN' } },
  db: {}
}))

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' }
}))

vi.mock('@/stores/user/useUserAccess', () => ({
  useUserAccess: () => ({
    profile: ref({ uid: 'admin-1', mail: 'admin@lospinos.com', nombre: 'PABLO ADMIN', roles: ['admin'] }),
    loadUserAccess: vi.fn().mockResolvedValue({ roles: ['admin'], activo: true })
  })
}))

vi.mock('@/modules/admin/services/BackupService', () => ({
  BackupService: {
    exportBackup: (...args) => mockExportBackup(...args),
    restoreBackup: (...args) => mockRestoreBackup(...args)
  }
}))

import AdminBackup from '@/modules/admin/views/AdminBackup.vue'

describe('AdminBackup.vue (funcional)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    global.URL.createObjectURL = vi.fn(() => 'blob:backup-test')
    global.URL.revokeObjectURL = vi.fn()
  })

  it('exporta backup JSON completo y muestra conteo por colección', async () => {
    const samplePayload = buildBackupPayload({
      collectionsData: {
        socios: [{ id: 's1', data: { nombre: 'JUAN' } }],
        tarifas: [{ id: 'ADHERENTE', data: { montoBase: 21000 } }]
      },
      exportedBy: { uid: 'admin-1', email: 'admin@lospinos.com', nombre: 'PABLO ADMIN' }
    })
    mockExportBackup.mockResolvedValue(samplePayload)

    const wrapper = mount(AdminBackup)
    await flushPromises()

    const exportBtn = wrapper.findAll('button').find((b) => b.text().includes('Descargar Backup completo'))
    await exportBtn.trigger('click')
    await flushPromises()

    expect(mockExportBackup).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Backup generado y descargado')
    expect(wrapper.text()).toContain('2 documentos')
  })

  it('valida archivo JSON, exige escribir RESTAURAR y ejecuta BackupService.restoreBackup', async () => {
    const validPayload = buildBackupPayload({
      collectionsData: {
        tarifas: [{ id: 'ADHERENTE', data: { montoBase: 21000 } }],
        anulaciones_cuotas: [{ id: 'an-1', data: { motivo: 'Error' } }]
      }
    })
    mockRestoreBackup.mockResolvedValue({
      restoredCount: 1,
      skippedExisting: 1,
      batchesCommitted: 1,
      statsByCollection: {
        tarifas: { label: 'Tarifas Vigentes', restored: 1, skipped: 0 },
        anulaciones_cuotas: { label: 'Anulaciones de Cobros', restored: 0, skipped: 1 }
      }
    })

    const wrapper = mount(AdminBackup)
    await flushPromises()

    const fileInput = wrapper.find('input[type="file"]')
    const fakeFile = {
      name: 'backup-club.json',
      text: () => Promise.resolve(JSON.stringify(validPayload))
    }
    Object.defineProperty(fileInput.element, 'files', {
      value: [fakeFile],
      configurable: true
    })
    await fileInput.trigger('change')
    await flushPromises()

    expect(wrapper.text()).toContain('Vista Previa del Backup')
    expect(wrapper.text()).toContain('Tarifas Vigentes')
    expect(wrapper.text()).toContain('Solo inserta faltantes (auditoría inmutable)')

    // Botón deshabilitado antes de escribir RESTAURAR
    const restoreBtn = wrapper.findAll('button').find((b) => b.text().includes('Restaurar colecciones seleccionadas'))
    expect(restoreBtn.attributes('disabled')).toBeDefined()

    // Escribir RESTAURAR habilita el botón y dispara la restauración
    await wrapper.find('input[placeholder*="RESTAURAR"]').setValue('RESTAURAR')
    await flushPromises()
    expect(restoreBtn.attributes('disabled')).toBeUndefined()

    await restoreBtn.trigger('click')
    await flushPromises()

    expect(mockRestoreBackup).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Restauración completada: 1 documento(s) escrito(s)')
    expect(wrapper.text()).toContain('1 omitido(s)')
  })
})
