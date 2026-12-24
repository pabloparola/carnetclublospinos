import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import RegistroSocio from '@/modules/carnet/views/RegistroSocio.vue'
import { RegistroSocioService } from '@/modules/carnet/services/RegistroSocioService'
import { setTheme } from '@/composables/useTheme'

vi.mock('@/modules/carnet/services/RegistroSocioService', () => ({
  RegistroSocioService: {
    registrarSocio: vi.fn()
  }
}))

describe('RegistroSocio.vue (funcional)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    setTheme('dark')
  })

  function mountView() {
    return mount(RegistroSocio, {
      global: {
        stubs: {
          RouterLink: { template: '<a><slot /></a>' }
        }
      }
    })
  }

  it('acepta nombres cortos no vacíos (sin mínimo de 10 caracteres) y registra al socio', async () => {
    RegistroSocioService.registrarSocio.mockResolvedValue({ user: { uid: 'u1' }, socio: { id: 's1' } })
    const wrapper = mountView()

    await wrapper.find('#nombre').setValue('Ana')
    await wrapper.find('#apellido').setValue('Gomez')
    await wrapper.find('#dni').setValue('35111222')
    await wrapper.find('#nacimiento').setValue('1995-05-10')
    await wrapper.find('#mail').setValue('ana@ejemplo.com')
    await wrapper.find('#telefono').setValue('1155556666')
    await wrapper.find('#actividad').setValue('HOCKEY')
    await wrapper.find('#password').setValue('123456')
    await wrapper.find('#passwordConfirm').setValue('123456')

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(RegistroSocioService.registrarSocio).toHaveBeenCalledTimes(1)
    expect(RegistroSocioService.registrarSocio).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: 'Ana', apellido: 'Gomez', dni: '35111222' })
    )
    expect(wrapper.text()).toContain('Registro realizado con éxito')
  })

  it('bloquea el envío si las contraseñas no coinciden', async () => {
    const wrapper = mountView()

    await wrapper.find('#nombre').setValue('Ana')
    await wrapper.find('#password').setValue('123456')
    await wrapper.find('#passwordConfirm').setValue('654321')

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(RegistroSocioService.registrarSocio).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Las contraseñas no coinciden.')
  })

  it('alterna tema claro/oscuro desde el botón de la cabecera', async () => {
    const wrapper = mountView()
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    await wrapper.find('.registro-theme-btn').trigger('click')
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(localStorage.getItem('club_los_pinos_theme')).toBe('light')
  })
})
