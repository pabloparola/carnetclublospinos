import { auth } from '@/firebase'

const API_BASE = '/api/pagos/admin'

async function getAuthHeaders() {
  const user = auth.currentUser
  if (!user || typeof user.getIdToken !== 'function') {
    throw new Error('Debés iniciar sesión como administrador para acceder a las integraciones.')
  }
  const token = await user.getIdToken()
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Accept: 'application/json'
  }
}

async function parseJson(res) {
  let body = null
  try {
    body = await res.json()
  } catch {
    body = null
  }
  if (!res.ok) {
    const err = new Error(body?.error || `Error del servidor (HTTP ${res.status}).`)
    err.status = res.status
    throw err
  }
  return body
}

export class IntegracionesService {
  static async getIntegraciones() {
    const headers = await getAuthHeaders()
    const res = await fetch(`${API_BASE}/integraciones`, {
      method: 'GET',
      headers
    })
    return parseJson(res)
  }

  static async saveMercadoPago({ accessToken = '', habilitado = true, clearToken = false }) {
    const headers = await getAuthHeaders()
    const res = await fetch(`${API_BASE}/mercadopago`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ accessToken, habilitado, clearToken })
    })
    return parseJson(res)
  }

  static async testMercadoPago(accessToken = '') {
    const headers = await getAuthHeaders()
    const res = await fetch(`${API_BASE}/mercadopago/test`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ accessToken })
    })
    return parseJson(res)
  }

  static async saveMail({
    gmailUser = '',
    gmailAppPassword = '',
    remitenteNombre = 'Club Los Pinos',
    smtpHost = 'smtp.gmail.com',
    smtpPort = 465,
    habilitado = true,
    clearCredentials = false
  }) {
    const headers = await getAuthHeaders()
    const res = await fetch(`${API_BASE}/mail`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        gmailUser,
        gmailAppPassword,
        remitenteNombre,
        smtpHost,
        smtpPort,
        habilitado,
        clearCredentials
      })
    })
    return parseJson(res)
  }

  static async testMail({
    gmailUser = '',
    gmailAppPassword = '',
    remitenteNombre = 'Club Los Pinos',
    smtpHost = 'smtp.gmail.com',
    smtpPort = 465,
    testTo = ''
  }) {
    const headers = await getAuthHeaders()
    const res = await fetch(`${API_BASE}/mail/test`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        gmailUser,
        gmailAppPassword,
        remitenteNombre,
        smtpHost,
        smtpPort,
        testTo
      })
    })
    return parseJson(res)
  }
}
