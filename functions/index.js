import { initializeApp } from 'firebase-admin/app'
import { FieldValue } from 'firebase-admin/firestore'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'
import { defineSecret } from 'firebase-functions/params'
import nodemailer from 'nodemailer'

initializeApp()

const gmailUser = defineSecret('GMAIL_USER')
const gmailAppPassword = defineSecret('GMAIL_APP_PASSWORD')

/**
 * Se dispara automáticamente al crearse un documento en la colección `mail`.
 * Reemplaza a la extensión Trigger Email de Firebase usando Nodemailer + Gmail SMTP.
 */
export const sendMailOnCreate = onDocumentCreated(
  {
    document: 'mail/{mailId}',
    region: 'us-central1',
    secrets: [gmailUser, gmailAppPassword]
  },
  async (event) => {
    const snap = event.data
    if (!snap) return

    const data = snap.data()
    const toList = Array.isArray(data.to) ? data.to : data.to ? [data.to] : []
    const message = data.message || {}

    if (toList.length === 0 || (!message.subject && !message.html && !message.text)) {
      await snap.ref.update({
        delivery: {
          state: 'ERROR',
          error: 'Documento inválido: falta destinatario (to) o contenido (message).',
          endTime: FieldValue.serverTimestamp()
        }
      })
      return
    }

    const user = gmailUser.value().trim()
    const pass = gmailAppPassword.value().trim()

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user, pass }
    })

    try {
      const info = await transporter.sendMail({
        from: `Club Los Pinos <${user}>`,
        to: toList.join(', '),
        subject: message.subject || 'Notificación — Club Los Pinos',
        text: message.text || '',
        html: message.html || ''
      })

      await snap.ref.update({
        delivery: {
          state: 'SUCCESS',
          messageId: info.messageId,
          accepted: info.accepted || [],
          endTime: FieldValue.serverTimestamp()
        }
      })
    } catch (error) {
      console.error('Error enviando correo:', error)
      await snap.ref.update({
        delivery: {
          state: 'ERROR',
          error: error.message || String(error),
          endTime: FieldValue.serverTimestamp()
        }
      })
    }
  }
)
