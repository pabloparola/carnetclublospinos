import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const mockSignIn = vi.hoisted(() => vi.fn())
const mockSendReset = vi.hoisted(() => vi.fn())
const mockPush = vi.hoisted(() => vi.fn())

vi.mock('@/firebase', () => ({
  auth: {}
}))

vi.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: (...args) => mockSignIn(...args),
  sendPasswordResetEmail: (...args) => mockSendReset(...args)
}))

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' },
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ push: (...args) => mockPush(...args) })
}))

import IngresoSocio from '@/modules/carnet/views/IngresoSocio.vue'

describe('IngresoSocio.vue (recuperación de contraseña)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('pide ingresar email si se pulsa Olvidaste tu contraseña sin mail', async () => {
    const wrapper = mount(IngresoSocio)
    await wrapper.find('.ingreso-reset-btn').trigger('click')
    await flushPromises()

    expect(mockSendReset).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Ingresá tu email arriba')
  })

  it('envía correo de recuperación cuando el email está completo', async () => {
    mockSendReset.mockResolvedValue()
    const wrapper = mount(IngresoSocio)

    await wrapper.find('#mail').setValue('socio@ejemplo.com')
    await wrapper.find('.ingreso-reset-btn').trigger('click')
    await flushPromises()

    expect(mockSendReset).toHaveBeenCalledWith({}, 'socio@ejemplo.com')
    expect(wrapper.text()).toContain('Te enviamos un enlace para restablecer tu contraseña')
  })
})
