import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'

const mockAuth = vi.hoisted(() => ({
  currentUser: null,
  authStateReady: vi.fn().mockResolvedValue()
}))

vi.mock('@/firebase', () => ({
  auth: mockAuth,
  db: {},
  storage: {}
}))

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  sendEmailVerification: vi.fn(),
  signInWithEmailAndPassword: vi.fn()
}))

vi.mock('firebase/firestore', () => ({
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
  serverTimestamp: vi.fn()
}))

import { routes, getAuthenticatedUser } from '@/router/index.js'

describe('Router Auth Guard (funcional)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAuth.currentUser = null
    mockAuth.authStateReady.mockResolvedValue()
  })

  function buildTestRouter() {
    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes
    })
    testRouter.beforeEach(async (to) => {
      if (!to.meta?.requiresAuth) return true
      const user = await getAuthenticatedUser()
      if (!user) {
        return {
          name: 'ingreso-socio',
          query: { redirect: to.fullPath }
        }
      }
      return true
    })
    return testRouter
  }

  it('bloquea el acceso a /dashboard cuando no hay sesión válida y redirige a /ingreso', async () => {
    const testRouter = buildTestRouter()
    await testRouter.push('/dashboard')
    await testRouter.isReady()

    expect(testRouter.currentRoute.value.name).toBe('ingreso-socio')
    expect(testRouter.currentRoute.value.path).toBe('/ingreso')
    expect(testRouter.currentRoute.value.query.redirect).toBe('/dashboard')
  })

  it('permite acceder a /dashboard cuando el dispositivo tiene una sesión válida', async () => {
    mockAuth.currentUser = { uid: 'uid-valido', email: 'socio@ejemplo.com' }
    const testRouter = buildTestRouter()
    await testRouter.push('/dashboard')
    await testRouter.isReady()

    expect(testRouter.currentRoute.value.name).toBe('socio-dashboard')
    expect(testRouter.currentRoute.value.path).toBe('/dashboard')
  })
})
