import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'

const mockAuth = vi.hoisted(() => ({
  currentUser: null,
  authStateReady: vi.fn().mockResolvedValue()
}))

const mockLoadUserAccess = vi.hoisted(() => vi.fn())

vi.mock('@/firebase', () => ({
  auth: mockAuth,
  db: {},
  storage: {}
}))

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  sendEmailVerification: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn()
}))

vi.mock('firebase/firestore', () => ({
  Timestamp: { fromDate: vi.fn((d) => d) },
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  addDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  setDoc: vi.fn(),
  runTransaction: vi.fn(),
  serverTimestamp: vi.fn(),
  writeBatch: vi.fn()
}))

vi.mock('@/stores/user/useUserAccess', () => ({
  loadUserAccess: (...args) => mockLoadUserAccess(...args),
  clearUserAccess: vi.fn(),
  useUserAccess: () => ({
    can: () => false,
    loadUserAccess: mockLoadUserAccess,
    clearUserAccess: vi.fn()
  })
}))

import { routes, authGuard } from '@/router/index.js'

describe('Router Auth & RBAC Guard (funcional)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAuth.currentUser = null
    mockAuth.authStateReady.mockResolvedValue()
    mockLoadUserAccess.mockResolvedValue({
      uid: 'uid-valido',
      roles: ['socio'],
      deportesAsignados: [],
      activo: true
    })
  })

  function buildTestRouter() {
    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes
    })
    testRouter.beforeEach(authGuard)
    return testRouter
  }

  it('bloquea /dashboard sin sesión válida y redirige a /ingreso', async () => {
    const testRouter = buildTestRouter()
    await testRouter.push('/dashboard')
    await testRouter.isReady()

    expect(testRouter.currentRoute.value.name).toBe('ingreso-socio')
    expect(testRouter.currentRoute.value.query.redirect).toBe('/dashboard')
  })

  it('permite /dashboard con sesión válida', async () => {
    mockAuth.currentUser = { uid: 'uid-valido', email: 'socio@ejemplo.com' }
    const testRouter = buildTestRouter()
    await testRouter.push('/dashboard')
    await testRouter.isReady()

    expect(testRouter.currentRoute.value.name).toBe('socio-dashboard')
  })

  it('bloquea /admin/socios para rol socio y redirige a /dashboard?denied=1', async () => {
    mockAuth.currentUser = { uid: 'uid-socio' }
    mockLoadUserAccess.mockResolvedValue({ uid: 'uid-socio', roles: ['socio'], activo: true })

    const testRouter = buildTestRouter()
    await testRouter.push('/admin/socios')
    await testRouter.isReady()

    expect(testRouter.currentRoute.value.name).toBe('socio-dashboard')
    expect(testRouter.currentRoute.value.query.denied).toBe('1')
  })

  it('permite /admin/socios a administrativo pero le bloquea /admin/usuarios y /manager', async () => {
    mockAuth.currentUser = { uid: 'uid-staff' }
    mockLoadUserAccess.mockResolvedValue({ uid: 'uid-staff', roles: ['administrativo'], activo: true })

    const testRouter = buildTestRouter()
    await testRouter.push('/admin/socios')
    await testRouter.isReady()
    expect(testRouter.currentRoute.value.name).toBe('admin-socios')

    await testRouter.push('/admin/usuarios')
    expect(testRouter.currentRoute.value.name).toBe('socio-dashboard')
    expect(testRouter.currentRoute.value.query.denied).toBe('1')

    await testRouter.push('/manager')
    expect(testRouter.currentRoute.value.name).toBe('socio-dashboard')
    expect(testRouter.currentRoute.value.query.denied).toBe('1')
  })

  it('permite /admin/socios a manager (para dar de alta socios) pero le bloquea /admin/templates-mail y /admin/usuarios', async () => {
    mockAuth.currentUser = { uid: 'uid-mgr' }
    mockLoadUserAccess.mockResolvedValue({
      uid: 'uid-mgr',
      roles: ['manager'],
      deportesAsignados: ['RUGBY'],
      activo: true
    })

    const testRouter = buildTestRouter()
    await testRouter.push('/admin/socios')
    await testRouter.isReady()
    expect(testRouter.currentRoute.value.name).toBe('admin-socios')

    await testRouter.push('/admin/templates-mail')
    expect(testRouter.currentRoute.value.name).toBe('socio-dashboard')
    expect(testRouter.currentRoute.value.query.denied).toBe('1')

    await testRouter.push('/admin/usuarios')
    expect(testRouter.currentRoute.value.name).toBe('socio-dashboard')
    expect(testRouter.currentRoute.value.query.denied).toBe('1')

    await testRouter.push('/manager')
    expect(testRouter.currentRoute.value.name).toBe('manager-dashboard')

    await testRouter.push('/caja')
    expect(testRouter.currentRoute.value.name).toBe('socio-dashboard')
    expect(testRouter.currentRoute.value.query.denied).toBe('1')
  })

  it('permite /caja y /verificar a cajero pero le bloquea /admin/socios y /manager', async () => {
    mockAuth.currentUser = { uid: 'uid-cajero' }
    mockLoadUserAccess.mockResolvedValue({
      uid: 'uid-cajero',
      roles: ['cajero'],
      deportesAsignados: [],
      activo: true
    })

    const testRouter = buildTestRouter()
    await testRouter.push('/caja')
    await testRouter.isReady()
    expect(testRouter.currentRoute.value.name).toBe('caja-dashboard')

    await testRouter.push('/verificar/CLP-2026-TEST12345678')
    expect(testRouter.currentRoute.value.name).toBe('verificar-comprobante-codigo')

    await testRouter.push('/admin/grupos-familiares')
    expect(testRouter.currentRoute.value.name).toBe('admin-grupos-familiares')

    await testRouter.push('/manager')
    expect(testRouter.currentRoute.value.name).toBe('socio-dashboard')
    expect(testRouter.currentRoute.value.query.denied).toBe('1')

    // Socio no puede acceder a /verificar ni a /admin/grupos-familiares
    mockLoadUserAccess.mockResolvedValue({ uid: 'uid-socio', roles: ['socio'], activo: true })
    const socioRouter = buildTestRouter()
    await socioRouter.push('/verificar')
    await socioRouter.isReady()
    expect(socioRouter.currentRoute.value.name).toBe('socio-dashboard')
    expect(socioRouter.currentRoute.value.query.denied).toBe('1')

    const socioRouter2 = buildTestRouter()
    await socioRouter2.push('/admin/grupos-familiares')
    await socioRouter2.isReady()
    expect(socioRouter2.currentRoute.value.name).toBe('socio-dashboard')
    expect(socioRouter2.currentRoute.value.query.denied).toBe('1')
  })

  it('permite /admin/usuarios y /admin/backup solo a rol admin', async () => {
    mockAuth.currentUser = { uid: 'uid-admin' }
    mockLoadUserAccess.mockResolvedValue({ uid: 'uid-admin', roles: ['socio', 'admin'], activo: true })

    const testRouter = buildTestRouter()
    await testRouter.push('/admin/usuarios')
    await testRouter.isReady()
    expect(testRouter.currentRoute.value.name).toBe('admin-usuarios')

    await testRouter.push('/admin/backup')
    expect(testRouter.currentRoute.value.name).toBe('admin-backup')

    await testRouter.push('/admin/integraciones')
    expect(testRouter.currentRoute.value.name).toBe('admin-integraciones')

    await testRouter.push('/admin/landing')
    expect(testRouter.currentRoute.value.name).toBe('admin-landing-media')

    mockLoadUserAccess.mockResolvedValue({ uid: 'uid-staff', roles: ['administrativo'], activo: true })
    const staffRouter = buildTestRouter()
    await staffRouter.push('/admin/backup')
    await staffRouter.isReady()
    expect(staffRouter.currentRoute.value.name).toBe('socio-dashboard')
    expect(staffRouter.currentRoute.value.query.denied).toBe('1')

    const staffRouter2 = buildTestRouter()
    await staffRouter2.push('/admin/integraciones')
    await staffRouter2.isReady()
    expect(staffRouter2.currentRoute.value.name).toBe('socio-dashboard')
    expect(staffRouter2.currentRoute.value.query.denied).toBe('1')

    const staffRouter3 = buildTestRouter()
    await staffRouter3.push('/admin/landing')
    await staffRouter3.isReady()
    expect(staffRouter3.currentRoute.value.name).toBe('socio-dashboard')
    expect(staffRouter3.currentRoute.value.query.denied).toBe('1')
  })

  it('permite /porteria a portero y admin, y lo bloquea para socio', async () => {
    mockAuth.currentUser = { uid: 'uid-portero' }
    mockLoadUserAccess.mockResolvedValue({ uid: 'uid-portero', roles: ['portero'], activo: true })
    const porteroRouter = buildTestRouter()
    await porteroRouter.push('/porteria')
    await porteroRouter.isReady()
    expect(porteroRouter.currentRoute.value.name).toBe('porteria-dashboard')

    mockLoadUserAccess.mockResolvedValue({ uid: 'uid-admin', roles: ['admin'], activo: true })
    const adminRouter = buildTestRouter()
    await adminRouter.push('/porteria')
    await adminRouter.isReady()
    expect(adminRouter.currentRoute.value.name).toBe('porteria-dashboard')

    mockLoadUserAccess.mockResolvedValue({ uid: 'uid-socio', roles: ['socio'], activo: true })
    const socioRouter = buildTestRouter()
    await socioRouter.push('/porteria')
    await socioRouter.isReady()
    expect(socioRouter.currentRoute.value.name).toBe('socio-dashboard')
    expect(socioRouter.currentRoute.value.query.denied).toBe('1')
  })

  it('permite /pagar y /pagar/:dni sin iniciar sesión (link público para padres/tutores)', async () => {
    mockAuth.currentUser = null
    const publicRouter = buildTestRouter()
    await publicRouter.push('/pagar')
    await publicRouter.isReady()
    expect(publicRouter.currentRoute.value.name).toBe('pago-publico')

    await publicRouter.push('/pagar/48123456')
    expect(publicRouter.currentRoute.value.name).toBe('pago-publico-dni')
    expect(publicRouter.currentRoute.value.params.dni).toBe('48123456')
  })

  it('bloquea /book sin sesión y permite /book a socios autenticados', async () => {
    mockAuth.currentUser = null
    const anonRouter = buildTestRouter()
    await anonRouter.push('/book')
    await anonRouter.isReady()
    expect(anonRouter.currentRoute.value.name).toBe('ingreso-socio')
    expect(anonRouter.currentRoute.value.query.redirect).toBe('/book')

    mockAuth.currentUser = { uid: 'uid-socio' }
    const socioRouter = buildTestRouter()
    await socioRouter.push('/book')
    await socioRouter.isReady()
    expect(socioRouter.currentRoute.value.name).toBe('book-encuentros')
  })
})
