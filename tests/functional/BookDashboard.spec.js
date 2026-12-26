import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'

const mockOnAuthStateChanged = vi.fn()
const mockFindByUid = vi.fn()
const mockListEncuentros = vi.fn()
const mockUploadFoto = vi.fn()
const mockCreateEncuentro = vi.fn()
const mockProfile = ref({ uid: 'uid-socio', roles: ['socio'], deportesAsignados: [], activo: true })

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' }
}))

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (...args) => mockOnAuthStateChanged(...args)
}))

vi.mock('@/firebase', () => ({
  auth: { currentUser: { uid: 'uid-socio', email: 'socio@lospinos.com' } },
  db: {},
  storage: {}
}))

vi.mock('@/stores/user/useUserAccess', () => ({
  useUserAccess: () => ({
    profile: mockProfile,
    loadUserAccess: vi.fn().mockResolvedValue(mockProfile.value)
  })
}))

vi.mock('@/modules/carnet/services/SocioService', () => ({
  SocioService: {
    findByUid: (...args) => mockFindByUid(...args)
  }
}))

vi.mock('@/modules/book/services/BookService', () => ({
  BookService: {
    listEncuentros: (...args) => mockListEncuentros(...args),
    uploadFoto: (...args) => mockUploadFoto(...args),
    createEncuentro: (...args) => mockCreateEncuentro(...args),
    updateEncuentro: vi.fn(),
    deleteEncuentro: vi.fn(),
    deleteStoragePhotoQuietly: vi.fn()
  }
}))

import BookDashboard from '@/modules/book/views/BookDashboard.vue'

describe('BookDashboard.vue (funcional /book)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockProfile.value = { uid: 'uid-socio', roles: ['socio'], deportesAsignados: [], activo: true }
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb({ uid: 'uid-socio', email: 'socio@lospinos.com' })
    })
  })

  it('bloquea visualización de fotos si el socio aún está pendiente de aprobación', async () => {
    mockFindByUid.mockResolvedValue({ id: 'soc-pend', estado: 'pendiente_aprobacion', codigo: '' })

    const wrapper = mount(BookDashboard)
    await flushPromises()

    expect(wrapper.find('[data-testid="book-restricted-notice"]').exists()).toBe(true)
    expect(mockListEncuentros).not.toHaveBeenCalled()
  })

  it('muestra en primera pantalla el encuentro más nuevo de cada deporte/categoría, enlace externo y drill-down al historial', async () => {
    mockFindByUid.mockResolvedValue({ id: 'soc-ok', estado: 'activo', codigo: '1001' })
    mockListEncuentros.mockResolvedValue([
      {
        id: 'e-h1',
        deporte: 'HOCKEY',
        categoria: 'Octava',
        fecha: '2026-12-20',
        titulo: 'Encuentro Cierre',
        fotos: [{ url: 'https://cdn/h1.jpg' }],
        linkAlbumExterno: 'https://photos.app.goo.gl/hockey'
      },
      {
        id: 'e-r2',
        deporte: 'RUGBY',
        categoria: 'M12',
        fecha: '2026-12-18',
        titulo: 'Fecha 5 URBA',
        fotos: [{ url: 'https://cdn/r2a.jpg' }, { url: 'https://cdn/r2b.jpg' }, { url: 'https://cdn/r2c.jpg' }],
        linkAlbumExterno: 'https://photos.app.goo.gl/rugby'
      },
      {
        id: 'e-r1',
        deporte: 'RUGBY',
        categoria: 'M12',
        fecha: '2026-11-01',
        titulo: 'Fecha 1 URBA',
        fotos: [{ url: 'https://cdn/r1.jpg' }],
        linkAlbumExterno: ''
      }
    ])

    const wrapper = mount(BookDashboard)
    await flushPromises()

    // Socio común no ve botón de publicar
    expect(wrapper.find('[data-testid="btn-nuevo-encuentro"]').exists()).toBe(false)

    // Portada: 2 tarjetas (1 para Hockey Octava y 1 para Rugby M12 - la más nueva)
    const cards = wrapper.findAll('[data-testid="book-card"]')
    expect(cards).toHaveLength(2)
    expect(cards[0].text()).toContain('Encuentro Cierre')
    expect(cards[1].text()).toContain('Fecha 5 URBA')
    expect(cards[1].text()).not.toContain('Fecha 1 URBA')
    expect(cards[1].find('[data-testid="book-external-link"]').attributes('href')).toBe(
      'https://photos.app.goo.gl/rugby'
    )

    // Drill-down: Ver historial (2) en Rugby M12 muestra ambos ordenados más nuevo -> más viejo
    await cards[1].find('[data-testid="btn-ver-historial"]').trigger('click')
    await flushPromises()
    const historyCards = wrapper.findAll('[data-testid="book-card"]')
    expect(historyCards).toHaveLength(2)
    expect(historyCards[0].text()).toContain('Fecha 5 URBA')
    expect(historyCards[1].text()).toContain('Fecha 1 URBA')
  })

  it('permite a un manager publicar un encuentro con hasta 3 fotos y link externo', async () => {
    mockProfile.value = {
      uid: 'uid-mgr',
      roles: ['manager'],
      deportesAsignados: ['RUGBY'],
      activo: true,
      nombre: 'Coach Rugby'
    }
    mockFindByUid.mockResolvedValue(null)
    mockListEncuentros.mockResolvedValue([])
    mockUploadFoto.mockResolvedValue({ url: 'https://cdn/foto1.jpg', storagePath: 'book/rugby/1.jpg' })
    mockCreateEncuentro.mockResolvedValue({
      id: 'new-1',
      deporte: 'RUGBY',
      categoria: 'Escuelita',
      fecha: '2026-12-26',
      titulo: 'Jornada Escuelita',
      fotos: [{ url: 'https://cdn/foto1.jpg', storagePath: 'book/rugby/1.jpg' }],
      linkAlbumExterno: 'https://photos.app.goo.gl/escuelita'
    })

    const wrapper = mount(BookDashboard)
    await flushPromises()

    await wrapper.find('[data-testid="btn-nuevo-encuentro"]').trigger('click')
    await wrapper.find('[data-testid="input-book-titulo"]').setValue('Jornada Escuelita')
    await wrapper.find('[data-testid="input-book-link"]').setValue('https://photos.app.goo.gl/escuelita')

    const fileInput = wrapper.find('[data-testid="input-book-fotos"]')
    const fakeFile = new File(['img'], 'match.jpg', { type: 'image/jpeg' })
    Object.defineProperty(fileInput.element, 'files', { value: [fakeFile] })
    await fileInput.trigger('change')
    await flushPromises()

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(mockCreateEncuentro).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-testid="book-success"]').text()).toContain('Jornada Escuelita')
  })
})
