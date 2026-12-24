import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setTheme } from '@/composables/useTheme'

const mockOnAuthStateChanged = vi.fn()
const mockSignOut = vi.fn().mockResolvedValue()
const mockSendEmailVerification = vi.fn().mockResolvedValue()
const mockFindByUid = vi.fn()
const mockUpdate = vi.fn()
const mockListCuotasByUid = vi.fn().mockResolvedValue([])
const mockGetTarifasMap = vi.fn().mockResolvedValue({
  RUGBY_INFANTIL: { codigo: 'RUGBY_INFANTIL', montoBase: 15000, montoAdicional: 0 }
})
const mockReplace = vi.fn()
const mockStorageRef = vi.fn((_storage, path) => ({ path }))
const mockUploadBytes = vi.fn()
const mockGetDownloadURL = vi.fn()

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' },
  useRoute: () => ({ query: {} }),
  useRouter: () => ({
    replace: (...args) => mockReplace(...args)
  })
}))

vi.mock('@/stores/user/useUserAccess', () => ({
  useUserAccess: () => ({
    can: () => false,
    loadUserAccess: vi.fn().mockResolvedValue({ roles: ['socio'], activo: true }),
    clearUserAccess: vi.fn()
  })
}))

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (...args) => mockOnAuthStateChanged(...args),
  sendEmailVerification: (...args) => mockSendEmailVerification(...args),
  signOut: (...args) => mockSignOut(...args)
}))

vi.mock('firebase/storage', () => ({
  ref: (...args) => mockStorageRef(...args),
  uploadBytes: (...args) => mockUploadBytes(...args),
  getDownloadURL: (...args) => mockGetDownloadURL(...args)
}))

vi.mock('@/firebase', () => ({
  auth: {},
  storage: {}
}))

vi.mock('@/modules/carnet/services/SocioService', () => ({
  SocioService: {
    findByUid: (...args) => mockFindByUid(...args),
    update: (...args) => mockUpdate(...args)
  }
}))

vi.mock('@/modules/caja/services/CuotaService', () => ({
  CuotaService: {
    listByUid: (...args) => mockListCuotasByUid(...args)
  }
}))

vi.mock('@/modules/caja/services/TarifaService', () => ({
  TarifaService: {
    getTarifasMap: (...args) => mockGetTarifasMap(...args)
  }
}))

import SocioDashboard from '@/modules/carnet/views/SocioDashboard.vue'

function mountDashboard() {
  return mount(SocioDashboard, {
    global: {
      stubs: {
        QrcodeVue: {
          props: ['value'],
          template: '<div data-testid="qr-stub" :data-value="value" />'
        }
      }
    }
  })
}

describe('SocioDashboard.vue (funcional)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    setTheme('dark')
  })

  it('muestra datos del socio habilitado, botones si no tiene foto aprobada y permite alternar tema', async () => {
    mockFindByUid.mockResolvedValue({
      id: 'soc-1',
      nombre: 'JUAN',
      apellido: 'PEREZ',
      dni: '35123456',
      codigo: '1000',
      estado: 'activo',
      foto: '',
      fotoAprobada: ''
    })
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb({ uid: 'uid-abc' })
    })

    const wrapper = mountDashboard()
    await flushPromises()

    expect(wrapper.text()).toContain('JUAN')
    expect(wrapper.text()).toContain('PEREZ')
    expect(wrapper.text()).toContain('1000')
    expect(wrapper.text()).toContain('Carnet habilitado')
    const qrStub = wrapper.find('[data-testid="qr-stub"]')
    expect(qrStub.exists()).toBe(true)
    expect(qrStub.attributes('data-value')).toMatch(/^CLP1\|uid-abc\|\d+\|[0-9A-F]{8}$/)
    expect(wrapper.find('[data-testid="qr-timer"]').text()).toContain('QR dinámico')
    expect(wrapper.find('.carnet-photo-frame img').exists()).toBe(false)
    expect(wrapper.findAll('.carnet-photo-button').length).toBe(2)

    expect(document.documentElement.classList.contains('dark')).toBe(true)
    await wrapper.find('.dashboard-theme-btn').trigger('click')
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(localStorage.getItem('club_los_pinos_theme')).toBe('light')
  })

  it('NO muestra la foto en el carnet si fue subida pero aún no aprobada por el administrador', async () => {
    mockFindByUid.mockResolvedValue({
      id: 'soc-2',
      nombre: 'PABLO',
      apellido: 'PAROLA',
      dni: '22387265',
      codigo: '50000',
      estado: 'activo',
      foto: 'https://example.com/sin-aprobar.jpg',
      fotoAprobada: ''
    })
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb({ uid: 'uid-pablo' })
    })

    const wrapper = mountDashboard()
    await flushPromises()

    expect(wrapper.find('.carnet-photo-frame img').exists()).toBe(false)
    expect(wrapper.text()).toContain('Foto pendiente de aprobación')
  })

  it('muestra fotoAprobada, oculta botones de carga y los habilita al hacer clic en la foto', async () => {
    mockFindByUid.mockResolvedValue({
      id: 'soc-3',
      nombre: 'PABLO',
      apellido: 'PAROLA',
      dni: '22387265',
      codigo: '50000',
      estado: 'activo',
      foto: 'https://example.com/aprobada.jpg',
      fotoAprobada: 'https://example.com/aprobada.jpg'
    })
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb({ uid: 'uid-pablo' })
    })

    const wrapper = mountDashboard()
    await flushPromises()

    const img = wrapper.find('.carnet-photo-frame img')
    expect(img.exists()).toBe(true)
    expect(img.attributes('src')).toBe('https://example.com/aprobada.jpg')
    expect(wrapper.findAll('.carnet-photo-button').length).toBe(0)

    await wrapper.find('.carnet-photo-frame').trigger('click')
    expect(wrapper.findAll('.carnet-photo-button').length).toBe(2)

    await wrapper.find('.carnet-photo-frame').trigger('click')
    expect(wrapper.findAll('.carnet-photo-button').length).toBe(0)
  })

  it('al cambiar la foto mantiene visible la foto aprobada anterior y sube a una ruta versionada sin pisarla', async () => {
    const initialSocio = {
      id: 'soc-4',
      nombre: 'PABLO',
      apellido: 'PAROLA',
      dni: '22387265',
      codigo: '50000',
      estado: 'activo',
      foto: 'https://example.com/anterior-aprobada.jpg',
      fotoAprobada: 'https://example.com/anterior-aprobada.jpg'
    }
    mockFindByUid.mockResolvedValue(initialSocio)
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb({ uid: 'uid-pablo' })
    })
    mockUploadBytes.mockResolvedValue({})
    mockGetDownloadURL.mockResolvedValue('https://example.com/nueva-pendiente.jpg')
    mockUpdate.mockResolvedValue({
      ...initialSocio,
      foto: 'https://example.com/nueva-pendiente.jpg',
      fotoAprobada: 'https://example.com/anterior-aprobada.jpg'
    })

    const wrapper = mountDashboard()
    await flushPromises()

    await wrapper.find('.carnet-photo-frame').trigger('click')
    const fileInput = wrapper.find('input[type="file"]')
    const fakeFile = new File(['img'], 'nueva.jpg', { type: 'image/jpeg' })
    Object.defineProperty(fileInput.element, 'files', { value: [fakeFile] })
    await fileInput.trigger('change')
    await flushPromises()

    expect(mockStorageRef).toHaveBeenCalledTimes(1)
    const uploadedPath = mockStorageRef.mock.calls[0][1]
    expect(uploadedPath).toMatch(/^socios\/uid-pablo\/foto-\d+\.jpg$/)
    expect(uploadedPath).not.toBe('socios/uid-pablo/foto-perfil.jpg')
    expect(mockUpdate).toHaveBeenCalledWith('soc-4', {
      foto: 'https://example.com/nueva-pendiente.jpg'
    })

    const img = wrapper.find('.carnet-photo-frame img')
    expect(img.exists()).toBe(true)
    expect(img.attributes('src')).toBe('https://example.com/anterior-aprobada.jpg')
    expect(wrapper.text()).toContain('Nueva foto pendiente de aprobación')
    expect(wrapper.findAll('.carnet-photo-button').length).toBe(0)
  })

  it('redirige a /ingreso y no renderiza el carnet si no hay usuario autenticado', async () => {
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb(null)
    })

    const wrapper = mountDashboard()
    await flushPromises()

    expect(wrapper.find('.carnet-card').exists()).toBe(false)
    expect(mockReplace).toHaveBeenCalledWith({
      name: 'ingreso-socio',
      query: { redirect: '/dashboard' }
    })
  })

  it('al hacer clic en Salir cierra sesión en Firebase Auth y redirige a /ingreso', async () => {
    mockFindByUid.mockResolvedValue({
      id: 'soc-5',
      nombre: 'PABLO',
      apellido: 'PAROLA',
      dni: '22387265',
      codigo: '50000',
      estado: 'activo',
      foto: '',
      fotoAprobada: ''
    })
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb({ uid: 'uid-pablo' })
    })

    const wrapper = mountDashboard()
    await flushPromises()

    await wrapper.find('.dashboard-logout-btn').trigger('click')
    await flushPromises()

    expect(mockSignOut).toHaveBeenCalledTimes(1)
    expect(mockReplace).toHaveBeenCalledWith({ name: 'ingreso-socio' })
  })

  it('sincroniza mailVerificado=true en Firestore cuando Auth ya está verificado', async () => {
    mockFindByUid.mockResolvedValue({
      id: 'soc-6',
      nombre: 'ANA',
      apellido: 'LOPEZ',
      dni: '40111222',
      codigo: '1001',
      estado: 'activo',
      mailVerificado: false,
      foto: '',
      fotoAprobada: ''
    })
    mockUpdate.mockResolvedValue({
      id: 'soc-6',
      nombre: 'ANA',
      apellido: 'LOPEZ',
      dni: '40111222',
      codigo: '1001',
      estado: 'activo',
      mailVerificado: true,
      foto: '',
      fotoAprobada: ''
    })
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb({ uid: 'uid-ana', emailVerified: true, reload: vi.fn().mockResolvedValue() })
    })

    const wrapper = mountDashboard()
    await flushPromises()

    expect(mockUpdate).toHaveBeenCalledWith('soc-6', { mailVerificado: true })
    expect(wrapper.find('.dashboard-verify-banner').exists()).toBe(false)
  })

  it('muestra banner de verificación con botón reenviar y motivos de rechazo si existen', async () => {
    mockFindByUid.mockResolvedValue({
      id: 'soc-7',
      nombre: 'LUIS',
      apellido: 'DIAZ',
      dni: '41222333',
      codigo: '',
      estado: 'rechazado',
      motivoRechazo: 'DNI ilegible',
      motivoRechazoFoto: 'Foto borrosa',
      mailVerificado: false,
      foto: '',
      fotoAprobada: ''
    })
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb({ uid: 'uid-luis', emailVerified: false })
    })

    const wrapper = mountDashboard()
    await flushPromises()

    expect(wrapper.text()).toContain('Tu correo electrónico aún no está verificado.')
    expect(wrapper.text()).toContain('DNI ilegible')
    expect(wrapper.text()).toContain('Foto rechazada: Foto borrosa')

    await wrapper.find('.dashboard-verify-btn').trigger('click')
    await flushPromises()

    expect(mockSendEmailVerification).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Te reenviamos el correo de verificación')
  })

  it('cambia el estilo y estado del carnet cuando el socio tiene cuotas adeudadas', async () => {
    mockFindByUid.mockResolvedValue({
      id: 'soc-8',
      nombre: 'CARLOS',
      apellido: 'RUIZ',
      dni: '33444555',
      codigo: '1008',
      actividadId: 'RUGBY',
      estado: 'activo',
      mailVerificado: true,
      foto: '',
      fotoAprobada: ''
    })
    mockListCuotasByUid.mockResolvedValue([
      {
        id: 'soc-8_2025-10',
        periodo: '2025-10',
        tarifaCodigo: 'RUGBY_INFANTIL',
        montoOriginal: 10000,
        estado: 'pendiente'
      }
    ])
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb({ uid: 'uid-carlos', emailVerified: true })
    })

    const wrapper = mountDashboard()
    await flushPromises()

    expect(wrapper.find('.carnet-card-mora').exists()).toBe(true)
    expect(wrapper.text()).toContain('En mora')
    expect(wrapper.text()).toContain('15.000')
  })

  it('muestra el carnet desde caché local en modo offline si Firestore no responde', async () => {
    localStorage.setItem(
      'clp_carnet_offline_uid-offline',
      JSON.stringify({
        socio: {
          id: 'soc-off',
          nombre: 'SOFIA',
          apellido: 'OFFLINE',
          dni: '38999000',
          codigo: '2026',
          estado: 'activo',
          foto: '',
          fotoAprobada: ''
        },
        cuotas: [],
        tarifasMap: {},
        cachedAt: Date.now()
      })
    )
    mockFindByUid.mockRejectedValue(new Error('network offline'))
    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      cb({ uid: 'uid-offline', emailVerified: true })
    })

    const wrapper = mountDashboard()
    await flushPromises()

    expect(wrapper.text()).toContain('SOFIA')
    expect(wrapper.text()).toContain('2026')
    expect(wrapper.find('[data-testid="offline-badge"]').text()).toContain('Modo offline')
    expect(wrapper.find('[data-testid="qr-stub"]').attributes('data-value')).toMatch(
      /^CLP1\|uid-offline\|\d+\|[0-9A-F]{8}$/
    )
  })
})
