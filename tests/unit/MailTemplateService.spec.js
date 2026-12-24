import { describe, it, expect, vi } from 'vitest'

vi.mock('@/firebase', () => ({
  db: {}
}))

import {
  renderTemplateString,
  MailTemplateService,
  REGISTRO_SOCIO_TEMPLATE_ID
} from '@/modules/admin/services/MailTemplateService'

describe('MailTemplateService', () => {
  it('interpola variables {{clave}} correctamente en texto plano', () => {
    const out = renderTemplateString(
      'Hola {{nombre}} {{apellido}}, DNI {{dni}}',
      { nombre: 'ANA', apellido: 'PÉREZ', dni: '30111222' }
    )
    expect(out).toBe('Hola ANA PÉREZ, DNI 30111222')
  })

  it('escapa caracteres HTML cuando escapeValues es true', () => {
    const out = renderTemplateString(
      '<p>Hola {{nombre}}</p>',
      { nombre: '<script>alert(1)</script>' },
      { escapeValues: true }
    )
    expect(out).toBe('<p>Hola &lt;script&gt;alert(1)&lt;/script&gt;</p>')
  })

  it('expone template por defecto válido para registro_socio', () => {
    const def = MailTemplateService.getDefault(REGISTRO_SOCIO_TEMPLATE_ID)
    expect(def.enabled).toBe(true)
    expect(def.subject).toContain('{{nombre}}')
    expect(def.html).toContain('{{dni}}')
  })
})
