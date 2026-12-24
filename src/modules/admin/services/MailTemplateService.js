import { db } from '@/firebase'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'

export const MAIL_TEMPLATES_COLLECTION = 'mail_templates'
export const REGISTRO_SOCIO_TEMPLATE_ID = 'registro_socio'
export const COMPROBANTE_PAGO_TEMPLATE_ID = 'comprobante_pago'

export const TEMPLATE_VARIABLES = [
  { key: 'nombre', label: 'Nombre del socio', sample: 'Juan Carlos' },
  { key: 'apellido', label: 'Apellido', sample: 'Pérez' },
  { key: 'dni', label: 'DNI', sample: '35123456' },
  { key: 'mail', label: 'Email', sample: 'juan.perez@ejemplo.com' },
  { key: 'actividad', label: 'Actividad', sample: 'Rugby' },
  { key: 'estado', label: 'Estado inicial', sample: 'Pendiente de aprobación' },
  { key: 'clubNombre', label: 'Nombre del club', sample: 'Club Los Pinos' },
  { key: 'anio', label: 'Año actual', sample: String(new Date().getFullYear()) }
]

export const DEFAULT_TEMPLATES = {
  [REGISTRO_SOCIO_TEMPLATE_ID]: {
    id: REGISTRO_SOCIO_TEMPLATE_ID,
    name: 'Bienvenida / Registración de Socio',
    enabled: true,
    subject: '¡Bienvenido/a a {{clubNombre}}, {{nombre}}! Recibimos tu solicitud de registro',
    html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
  <div style="background-color: #14532d; color: #ffffff; padding: 20px 24px;">
    <h1 style="margin: 0; font-size: 20px;">{{clubNombre}}</h1>
    <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">Carnet Digital y Gestión de Socios</p>
  </div>
  <div style="padding: 24px;">
    <p style="margin-top: 0;">Hola <strong>{{nombre}} {{apellido}}</strong>,</p>
    <p>Recibimos correctamente tu solicitud de registración en <strong>{{clubNombre}}</strong>.</p>
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin: 16px 0;">
      <p style="margin: 4px 0;"><strong>DNI:</strong> {{dni}}</p>
      <p style="margin: 4px 0;"><strong>Actividad:</strong> {{actividad}}</p>
      <p style="margin: 4px 0;"><strong>Estado actual:</strong> {{estado}}</p>
    </div>
    <p>Recordá verificar tu correo electrónico desde el enlace que te enviamos y cargar tu foto de perfil desde tu panel. Un usuario administrativo revisará tus datos y te asignará tu código de socio para habilitar tu carnet digital.</p>
    <p style="margin-bottom: 0; color: #475569; font-size: 13px;">¡Te esperamos en el club!<br/>Equipo de Administración — {{clubNombre}} ({{anio}})</p>
  </div>
</div>`,
    text: `Hola {{nombre}} {{apellido}},

Recibimos correctamente tu solicitud de registración en {{clubNombre}}.

- DNI: {{dni}}
- Actividad: {{actividad}}
- Estado actual: {{estado}}

Recordá verificar tu correo electrónico y cargar tu foto de perfil desde tu panel. Un usuario administrativo revisará tus datos y te asignará tu código de socio para habilitar tu carnet digital.

Equipo de Administración — {{clubNombre}} ({{anio}})`
  },
  [COMPROBANTE_PAGO_TEMPLATE_ID]: {
    id: COMPROBANTE_PAGO_TEMPLATE_ID,
    name: 'Comprobante de Pago de Cuota',
    enabled: true,
    subject: 'Comprobante de Pago {{numeroRecibo}} — Período {{periodo}} | {{clubNombre}}',
    html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
  <div style="background-color: #14532d; color: #ffffff; padding: 20px 24px;">
    <h1 style="margin: 0; font-size: 20px;">{{clubNombre}}</h1>
    <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">Comprobante Oficial de Pago • {{numeroRecibo}}</p>
  </div>
  <div style="padding: 24px;">
    <p style="margin-top: 0;">Hola <strong>{{socioNombre}}</strong>,</p>
    <p>Confirmamos la imputación de tu cuota en <strong>{{clubNombre}}</strong>:</p>
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin: 16px 0;">
      <p style="margin: 4px 0;"><strong>Comprobante N°:</strong> {{numeroRecibo}}</p>
      <p style="margin: 4px 0;"><strong>N° Socio / DNI:</strong> N° {{socioCodigo}} • DNI {{socioDni}}</p>
      <p style="margin: 4px 0;"><strong>Período:</strong> {{periodo}} ({{tarifaNombre}})</p>
      <p style="margin: 4px 0;"><strong>Fecha de pago:</strong> {{fechaPago}}</p>
      <p style="margin: 4px 0;"><strong>Método de pago:</strong> {{metodoPagoLabel}}</p>
      <p style="margin: 8px 0 0; font-size: 16px; color: #14532d;"><strong>Importe abonado: {{montoPagadoFormatted}}</strong></p>
    </div>
    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px 16px; margin: 16px 0;">
      <p style="margin: 0; font-size: 13px; color: #14532d;"><strong>Código de verificación antifraude:</strong> {{codigo}}</p>
      <p style="margin: 4px 0 0; font-size: 12px; color: #475569;">Verificación en Tesorería: {{verificacionUrl}}</p>
    </div>
    <p style="margin-bottom: 0; color: #475569; font-size: 13px;">¡Muchas gracias!<br/>Tesorería — {{clubNombre}} ({{anio}})</p>
  </div>
</div>`,
    text: `Comprobante de Pago {{numeroRecibo}} — {{clubNombre}}

Socio: {{socioNombre}} (N° {{socioCodigo}} • DNI {{socioDni}})
Período: {{periodo}} ({{tarifaNombre}})
Fecha de pago: {{fechaPago}}
Método de pago: {{metodoPagoLabel}}
Importe abonado: {{montoPagadoFormatted}}
Código de verificación: {{codigo}}
Verificación: {{verificacionUrl}}

Tesorería — {{clubNombre}} ({{anio}})`
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Reemplaza placeholders {{clave}} en una cadena de template.
 * Si escapeValues es true, escapa caracteres HTML en los valores reemplazados.
 */
export function renderTemplateString(template, variables = {}, { escapeValues = false } = {}) {
  if (!template) return ''
  return String(template).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const raw = variables[key] ?? ''
    return escapeValues ? escapeHtml(raw) : String(raw)
  })
}

export class MailTemplateService {
  static getDefault(templateId = REGISTRO_SOCIO_TEMPLATE_ID) {
    const fallback = DEFAULT_TEMPLATES[templateId]
    if (!fallback) {
      throw new Error(`No existe template por defecto para "${templateId}"`)
    }
    return { ...fallback }
  }

  /**
   * Obtiene el template desde Firestore (`mail_templates/{templateId}`).
   * Si no existe aún, devuelve el template por defecto sin fallar.
   */
  static async getTemplate(templateId = REGISTRO_SOCIO_TEMPLATE_ID) {
    const fallback = this.getDefault(templateId)
    try {
      const ref = doc(db, MAIL_TEMPLATES_COLLECTION, templateId)
      const snap = await getDoc(ref)
      if (!snap.exists()) {
        return { ...fallback, isCustom: false }
      }
      const data = snap.data()
      return {
        ...fallback,
        ...data,
        id: snap.id,
        isCustom: true
      }
    } catch (error) {
      console.warn(`No se pudo leer mail_templates/${templateId}, se usa fallback local.`, error)
      return { ...fallback, isCustom: false }
    }
  }

  /**
   * Guarda o actualiza un template en Firestore (`mail_templates/{templateId}`).
   */
  static async saveTemplate(templateId, { subject, html, text, enabled = true, name }) {
    if (!subject?.trim()) {
      throw new Error('El asunto del correo es obligatorio.')
    }
    if (!html?.trim() && !text?.trim()) {
      throw new Error('Debés completar el cuerpo HTML o texto del correo.')
    }

    const fallback = this.getDefault(templateId)
    const ref = doc(db, MAIL_TEMPLATES_COLLECTION, templateId)
    const payload = {
      name: name || fallback.name,
      enabled: Boolean(enabled),
      subject: subject.trim(),
      html: html ?? '',
      text: text ?? '',
      updatedAt: serverTimestamp()
    }
    await setDoc(ref, payload, { merge: true })
    return { id: templateId, ...payload, isCustom: true }
  }

  /**
   * Restaura el template en Firestore a los valores por defecto.
   */
  static async resetTemplate(templateId = REGISTRO_SOCIO_TEMPLATE_ID) {
    const fallback = this.getDefault(templateId)
    return this.saveTemplate(templateId, fallback)
  }
}
