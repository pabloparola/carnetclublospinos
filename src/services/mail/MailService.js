import { db } from '@/firebase'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import {
  MailTemplateService,
  REGISTRO_SOCIO_TEMPLATE_ID,
  renderTemplateString
} from '@/modules/admin/services/MailTemplateService'

export const MAIL_QUEUE_COLLECTION = 'mail'

const ESTADO_LABELS = {
  pendiente_aprobacion: 'Pendiente de aprobación',
  activo: 'Activo',
  rechazado: 'Rechazado'
}

export class MailService {
  /**
   * Encola un correo en la colección `mail` de Firestore
   * (compatible con la extensión oficial Firebase Trigger Email / Cloud Function).
   */
  static async sendFromTemplate({
    to,
    templateId = REGISTRO_SOCIO_TEMPLATE_ID,
    variables = {},
    meta = {}
  }) {
    if (!to) {
      throw new Error('El destinatario (to) es obligatorio para enviar el correo.')
    }

    const template = await MailTemplateService.getTemplate(templateId)
    if (template.enabled === false) {
      return { skipped: true, reason: 'template_disabled' }
    }

    const mergedVars = {
      clubNombre: 'Club Los Pinos',
      anio: String(new Date().getFullYear()),
      ...variables
    }

    const subject = renderTemplateString(template.subject, mergedVars, { escapeValues: false })
    const html = renderTemplateString(template.html, mergedVars, { escapeValues: true })
    const text = renderTemplateString(template.text, mergedVars, { escapeValues: false })

    const mailDoc = {
      to: Array.isArray(to) ? to : [to],
      message: {
        subject,
        html,
        text
      },
      meta: {
        templateId,
        ...meta,
        createdAt: serverTimestamp()
      }
    }

    const docRef = await addDoc(collection(db, MAIL_QUEUE_COLLECTION), mailDoc)
    return { id: docRef.id, skipped: false }
  }

  /**
   * Envía el correo de bienvenida/registración al socio recién creado.
   */
  static async sendRegistroSocioEmail(socio) {
    if (!socio?.mail) return { skipped: true, reason: 'missing_mail' }

    return this.sendFromTemplate({
      to: socio.mail,
      templateId: REGISTRO_SOCIO_TEMPLATE_ID,
      variables: {
        nombre: socio.nombre || '',
        apellido: socio.apellido || '',
        dni: socio.dni || '',
        mail: socio.mail || '',
        actividad: socio.actividadId || 'Sin especificar',
        estado: ESTADO_LABELS[socio.estado] || socio.estado || 'Pendiente de aprobación'
      },
      meta: {
        socioId: socio.id || '',
        uid: socio.uid || '',
        tipo: 'registro_socio'
      }
    })
  }
}
