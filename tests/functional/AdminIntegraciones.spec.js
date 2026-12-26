import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const mockGetIntegraciones = vi.fn()
const mockSaveMercadoPago = vi.fn()
const mockTestMercadoPago = vi.fn()
const mockSaveMail = vi.fn()
const mockTestMail = vi.fn()

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' }
}))

vi.mock('@/modules/admin/services/IntegracionesService', () => ({
  IntegracionesService: {
    getIntegraciones: (...args) => mockGetIntegraciones(...args),
    saveMercadoPago: (...args) => mockSaveMercadoPago(...args),
    testMercadoPago: (...args) => mockTestMercadoPago(...args),
    saveMail: (...args) => mockSaveMail(...args),
    testMail: (...args) => mockTestMail(...args)
  }
}))

import AdminIntegraciones from '@/modules/admin/views/AdminIntegraciones.vue'

describe('AdminIntegraciones.vue (funcional /admin/integraciones)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetIntegraciones.mockResolvedValue({
      ok: true,
      mercadopago: {
        configurado: true,
        activo: true,
        habilitado: true,
        fuente: 'secret_manager',
        modo: 'SANDBOX',
        tokenEnmascarado: 'TEST-203••••5223',
        mpUserId: ''
      },
      mail: {
        configurado: true,
        activo: true,
        habilitado: true,
        fuente: 'secret_manager',
        gmailUser: 'club@gmail.com',
        passwordEnmascarado: 'abcd••••wxyz',
        remitenteNombre: 'Club Los Pinos',
        smtpHost: 'smtp.gmail.com',
        smtpPort: 465
      }
    })
  })

  it('muestra credenciales enmascaradas, permite guardar MP_ACCESS_TOKEN y probar/guardar Mail SMTP', async () => {
    mockSaveMercadoPago.mockResolvedValue({
      ok: true,
      testResult: {
        ok: true,
        message: 'Conexión exitosa con Mercado Pago Checkout Pro (User ID 998877).'
      },
      mercadopago: {
        configurado: true,
        activo: true,
        habilitado: true,
        fuente: 'web',
        modo: 'PRODUCCION',
        tokenEnmascarado: 'APP_USR-••••9999',
        mpUserId: '998877'
      }
    })

    mockTestMail.mockResolvedValue({
      ok: true,
      message: 'Conexión SMTP verificada y correo de prueba enviado a admin@lospinos.com.'
    })

    mockSaveMail.mockResolvedValue({
      ok: true,
      mail: {
        configurado: true,
        activo: true,
        habilitado: true,
        fuente: 'web',
        gmailUser: 'tesoreria@lospinos.com',
        passwordEnmascarado: 'newp••••1234',
        remitenteNombre: 'Club Los Pinos',
        smtpHost: 'smtp.gmail.com',
        smtpPort: 465
      }
    })

    const wrapper = mount(AdminIntegraciones)
    await flushPromises()

    expect(wrapper.find('[data-testid="mp-masked-token"]').text()).toBe('TEST-203••••5223')
    expect(wrapper.find('[data-testid="mail-current-user"]').text()).toBe('club@gmail.com')
    expect(wrapper.find('[data-testid="mail-masked-pass"]').text()).toBe('abcd••••wxyz')

    // Guardar nuevo MP_ACCESS_TOKEN
    await wrapper.find('[data-testid="input-mp-token"]').setValue('APP_USR-12345-9999')
    await wrapper.find('[data-testid="btn-mp-save"]').trigger('click')
    await flushPromises()

    expect(mockSaveMercadoPago).toHaveBeenCalledWith({
      accessToken: 'APP_USR-12345-9999',
      habilitado: true,
      clearToken: false
    })
    expect(wrapper.find('[data-testid="mp-masked-token"]').text()).toBe('APP_USR-••••9999')
    expect(wrapper.find('[data-testid="mp-feedback"]').text()).toContain('Conexión exitosa')
    expect(wrapper.find('[data-testid="input-mp-token"]').element.value).toBe('')

    // Probar y guardar correo SMTP
    await wrapper.find('[data-testid="input-mail-user"]').setValue('tesoreria@lospinos.com')
    await wrapper.find('[data-testid="input-mail-pass"]').setValue('newpassapp1234')
    await wrapper.find('[data-testid="input-mail-test-to"]').setValue('admin@lospinos.com')
    await wrapper.find('[data-testid="btn-mail-test"]').trigger('click')
    await flushPromises()

    expect(mockTestMail).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-testid="mail-feedback"]').text()).toContain('correo de prueba enviado')

    await wrapper.find('[data-testid="btn-mail-save"]').trigger('click')
    await flushPromises()

    expect(mockSaveMail).toHaveBeenCalledWith(
      expect.objectContaining({
        gmailUser: 'tesoreria@lospinos.com',
        gmailAppPassword: 'newpassapp1234',
        habilitado: true
      })
    )
    expect(wrapper.find('[data-testid="mail-masked-pass"]').text()).toBe('newp••••1234')
    expect(wrapper.find('[data-testid="input-mail-pass"]').element.value).toBe('')
  })
})
