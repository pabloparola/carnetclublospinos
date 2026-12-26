import crypto from 'node:crypto'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'
import { onRequest } from 'firebase-functions/v2/https'
import { defineSecret } from 'firebase-functions/params'
import nodemailer from 'nodemailer'
import {
  DEFAULT_TARIFAS_BASE,
  buildMercadoPagoPreferencePayload,
  calcularMontoCuotaVigenteServer,
  createRateLimiter,
  detectMpTokenMode,
  evaluateWebhookPayment,
  formatNumeroReciboServer,
  generateComprobanteCodeServer,
  getLocalDateStringAR,
  isValidDni,
  maskSecret,
  normalizeDni,
  parseExternalReference,
  resolveEffectiveSecret,
  sanitizeSecretInput,
  sortPendientesFifo,
  validateFifoSelection
} from './src/pagosCore.js'

initializeApp()

const db = getFirestore()
const adminAuth = getAuth()

const gmailUser = defineSecret('GMAIL_USER')
const gmailAppPassword = defineSecret('GMAIL_APP_PASSWORD')
const mpAccessToken = defineSecret('MP_ACCESS_TOKEN')

const CONFIG_SECRETOS_COLLECTION = 'config_secretos'
const PUBLIC_ORIGIN = 'https://carnet-club-los-pinos.web.app'
const CACHE_TTL_MS = 30_000

const rateLimitIp = createRateLimiter({ windowMs: 60_000, maxRequests: 30 })
const rateLimitDni = createRateLimiter({ windowMs: 60_000, maxRequests: 15 })

const secretCache = {
  mercadopago: { data: null, loadedAt: 0 },
  mail: { data: null, loadedAt: 0 }
}

function invalidateSecretCache(key) {
  if (secretCache[key]) {
    secretCache[key] = { data: null, loadedAt: 0 }
  }
}

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
  return fwd || req.ip || 'unknown'
}

function readSecretParam(secretObj, envKey) {
  try {
    const val = sanitizeSecretInput(secretObj.value())
    if (val) return val
  } catch {
    // fallback a process.env
  }
  return sanitizeSecretInput(process.env[envKey])
}

async function loadSecretDoc(docId, forceRefresh = false) {
  const now = Date.now()
  const entry = secretCache[docId]
  if (!forceRefresh && entry && entry.data !== null && now - entry.loadedAt < CACHE_TTL_MS) {
    return entry.data
  }
  const snap = await db.collection(CONFIG_SECRETOS_COLLECTION).doc(docId).get()
  const data = snap.exists ? snap.data() : {}
  secretCache[docId] = { data, loadedAt: now }
  return data
}

async function getEffectiveMpConfig(forceRefresh = false) {
  const docData = await loadSecretDoc('mercadopago', forceRefresh)
  const envToken = readSecretParam(mpAccessToken, 'MP_ACCESS_TOKEN')
  const resolved = resolveEffectiveSecret(docData?.accessToken, envToken)
  const habilitadoFlag = docData?.habilitado !== false
  const activo = Boolean(resolved.value && habilitadoFlag)
  return {
    token: activo ? resolved.value : '',
    rawToken: resolved.value,
    fuente: resolved.fuente,
    habilitado: habilitadoFlag,
    activo,
    modo: detectMpTokenMode(resolved.value),
    docData
  }
}

async function getEffectiveMailConfig(forceRefresh = false) {
  const docData = await loadSecretDoc('mail', forceRefresh)
  const envUser = readSecretParam(gmailUser, 'GMAIL_USER')
  const envPass = readSecretParam(gmailAppPassword, 'GMAIL_APP_PASSWORD')
  const resolvedUser = resolveEffectiveSecret(docData?.gmailUser, envUser)
  const resolvedPass = resolveEffectiveSecret(docData?.gmailAppPassword, envPass)
  const habilitadoFlag = docData?.habilitado !== false
  const fuente =
    resolvedUser.fuente === 'web' || resolvedPass.fuente === 'web'
      ? 'web'
      : resolvedUser.fuente === 'secret_manager' && resolvedPass.fuente === 'secret_manager'
        ? 'secret_manager'
        : 'ninguno'
  return {
    user: resolvedUser.value,
    pass: resolvedPass.value,
    remitenteNombre: String(docData?.remitenteNombre || 'Club Los Pinos').trim() || 'Club Los Pinos',
    smtpHost: String(docData?.smtpHost || 'smtp.gmail.com').trim() || 'smtp.gmail.com',
    smtpPort: Number(docData?.smtpPort || 465) || 465,
    habilitado: habilitadoFlag,
    activo: Boolean(resolvedUser.value && resolvedPass.value && habilitadoFlag),
    fuente,
    docData
  }
}

async function requireAdminCaller(req, res) {
  const authHeader = String(req.headers.authorization || '')
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Se requiere autenticación de administrador.' })
    return null
  }
  let decoded = null
  try {
    decoded = await adminAuth.verifyIdToken(authHeader.slice(7).trim())
  } catch {
    res.status(401).json({ error: 'Sesión inválida o expirada. Volvé a iniciar sesión.' })
    return null
  }

  const profileSnap = await db.collection('usuarios').doc(decoded.uid).get()
  const profile = profileSnap.exists ? profileSnap.data() : null
  const roles = Array.isArray(profile?.roles) ? profile.roles : []
  if (!profile || profile.activo === false || !roles.includes('admin')) {
    res.status(403).json({ error: 'Acceso restringido exclusivamente al rol Administrador.' })
    return null
  }

  return {
    uid: decoded.uid,
    email: decoded.email || profile.mail || '',
    nombre: profile.nombre || decoded.name || decoded.email || decoded.uid
  }
}

async function testMercadoPagoTokenLive(tokenToTest) {
  const clean = sanitizeSecretInput(tokenToTest)
  if (!clean) {
    return {
      ok: false,
      usersMeOk: false,
      checkoutProOk: false,
      httpStatus: 400,
      message: 'No hay ningún MP_ACCESS_TOKEN para probar.'
    }
  }

  const headers = {
    Authorization: `Bearer ${clean}`,
    'Content-Type': 'application/json'
  }

  let usersMeOk = false
  let mpUserId = ''
  let mpSiteId = ''
  let isTestUser = false
  let usersErr = ''

  try {
    const meRes = await fetch('https://api.mercadopago.com/users/me', { headers })
    const meJson = await meRes.json().catch(() => ({}))
    if (meRes.ok && meJson?.id) {
      usersMeOk = true
      mpUserId = String(meJson.id)
      mpSiteId = String(meJson.site_id || '')
      isTestUser = Array.isArray(meJson.tags) && meJson.tags.includes('test_user')
    } else {
      usersErr = meJson?.message || `HTTP ${meRes.status}`
    }
  } catch (err) {
    usersErr = err.message || 'Error de red consultando /users/me'
  }

  try {
    const prefRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        items: [
          {
            title: 'Prueba de conexión Club Los Pinos',
            quantity: 1,
            currency_id: 'ARS',
            unit_price: 100
          }
        ],
        external_reference: 'clp1|healthcheck|test'
      })
    })
    const prefJson = await prefRes.json().catch(() => ({}))
    if (prefRes.ok && (prefJson?.init_point || prefJson?.sandbox_init_point)) {
      return {
        ok: true,
        usersMeOk,
        checkoutProOk: true,
        mpUserId,
        mpSiteId,
        isTestUser,
        modo: detectMpTokenMode(clean),
        httpStatus: prefRes.status,
        message: `Conexión exitosa con Mercado Pago Checkout Pro (User ID ${mpUserId || '—'}${isTestUser ? ' • Cuenta de prueba' : ''}).`
      }
    }
    const detail = prefJson?.message || prefJson?.error || `HTTP ${prefRes.status}`
    return {
      ok: false,
      usersMeOk,
      checkoutProOk: false,
      mpUserId,
      mpSiteId,
      isTestUser,
      modo: detectMpTokenMode(clean),
      httpStatus: prefRes.status,
      message: `Mercado Pago rechazó Checkout Pro (${prefRes.status}: ${detail}).${usersErr ? ` (/users/me: ${usersErr})` : ''}`
    }
  } catch (err) {
    return {
      ok: false,
      usersMeOk,
      checkoutProOk: false,
      mpUserId,
      mpSiteId,
      isTestUser,
      modo: detectMpTokenMode(clean),
      httpStatus: 502,
      message: `Error de red al probar Checkout Pro: ${err.message || String(err)}`
    }
  }
}

function serializeTimestampIso(ts) {
  if (!ts) return ''
  if (typeof ts.toDate === 'function') return ts.toDate().toISOString()
  if (ts instanceof Date) return ts.toISOString()
  return String(ts)
}

async function handleAdminGetIntegraciones(req, res) {
  const admin = await requireAdminCaller(req, res)
  if (!admin) return

  const [mpCfg, mailCfg] = await Promise.all([
    getEffectiveMpConfig(true),
    getEffectiveMailConfig(true)
  ])

  return res.status(200).json({
    ok: true,
    mercadopago: {
      configurado: Boolean(mpCfg.rawToken),
      activo: mpCfg.activo,
      habilitado: mpCfg.habilitado,
      fuente: mpCfg.fuente,
      modo: mpCfg.modo,
      tokenEnmascarado: maskSecret(mpCfg.rawToken),
      mpUserId: mpCfg.docData?.mpUserId || '',
      mpSiteId: mpCfg.docData?.mpSiteId || '',
      isTestUser: Boolean(mpCfg.docData?.isTestUser),
      checkoutProOk: mpCfg.docData?.checkoutProOk ?? null,
      updatedByEmail: mpCfg.docData?.updatedByEmail || '',
      updatedAt: serializeTimestampIso(mpCfg.docData?.updatedAt)
    },
    mail: {
      configurado: Boolean(mailCfg.user && mailCfg.pass),
      activo: mailCfg.activo,
      habilitado: mailCfg.habilitado,
      fuente: mailCfg.fuente,
      gmailUser: mailCfg.user,
      passwordEnmascarado: maskSecret(mailCfg.pass),
      remitenteNombre: mailCfg.remitenteNombre,
      smtpHost: mailCfg.smtpHost,
      smtpPort: mailCfg.smtpPort,
      updatedByEmail: mailCfg.docData?.updatedByEmail || '',
      updatedAt: serializeTimestampIso(mailCfg.docData?.updatedAt)
    }
  })
}

async function handleAdminSaveMercadoPago(req, res) {
  const admin = await requireAdminCaller(req, res)
  if (!admin) return

  const { accessToken = '', habilitado = true, clearToken = false } = req.body || {}
  const docRef = db.collection(CONFIG_SECRETOS_COLLECTION).doc('mercadopago')
  const existingSnap = await docRef.get()
  const existing = existingSnap.exists ? existingSnap.data() : {}

  const cleanToken = sanitizeSecretInput(accessToken)
  const nextToken = clearToken ? '' : cleanToken || existing.accessToken || ''

  let testResult = null
  if (cleanToken && !clearToken) {
    testResult = await testMercadoPagoTokenLive(cleanToken)
  }

  const updateData = {
    accessToken: nextToken,
    habilitado: Boolean(habilitado),
    updatedByUid: admin.uid,
    updatedByEmail: admin.email,
    updatedAt: FieldValue.serverTimestamp()
  }

  if (clearToken) {
    updateData.mpUserId = ''
    updateData.mpSiteId = ''
    updateData.isTestUser = false
    updateData.checkoutProOk = null
  } else if (testResult) {
    updateData.mpUserId = testResult.mpUserId || ''
    updateData.mpSiteId = testResult.mpSiteId || ''
    updateData.isTestUser = Boolean(testResult.isTestUser)
    updateData.checkoutProOk = Boolean(testResult.checkoutProOk)
  }

  await docRef.set(updateData, { merge: true })
  invalidateSecretCache('mercadopago')

  const mpCfg = await getEffectiveMpConfig(true)
  return res.status(200).json({
    ok: true,
    testResult,
    mercadopago: {
      configurado: Boolean(mpCfg.rawToken),
      activo: mpCfg.activo,
      habilitado: mpCfg.habilitado,
      fuente: mpCfg.fuente,
      modo: mpCfg.modo,
      tokenEnmascarado: maskSecret(mpCfg.rawToken),
      mpUserId: mpCfg.docData?.mpUserId || '',
      mpSiteId: mpCfg.docData?.mpSiteId || '',
      isTestUser: Boolean(mpCfg.docData?.isTestUser),
      checkoutProOk: mpCfg.docData?.checkoutProOk ?? null,
      updatedByEmail: admin.email,
      updatedAt: new Date().toISOString()
    }
  })
}

async function handleAdminTestMercadoPago(req, res) {
  const admin = await requireAdminCaller(req, res)
  if (!admin) return

  const cleanInput = sanitizeSecretInput(req.body?.accessToken)
  const mpCfg = await getEffectiveMpConfig(true)
  const tokenToTest = cleanInput || mpCfg.rawToken

  const result = await testMercadoPagoTokenLive(tokenToTest)
  return res.status(200).json({ ok: result.ok, result })
}

async function handleAdminSaveMail(req, res) {
  const admin = await requireAdminCaller(req, res)
  if (!admin) return

  const {
    gmailUser: inputUser = '',
    gmailAppPassword: inputPass = '',
    remitenteNombre = 'Club Los Pinos',
    smtpHost = 'smtp.gmail.com',
    smtpPort = 465,
    habilitado = true,
    clearCredentials = false
  } = req.body || {}

  const docRef = db.collection(CONFIG_SECRETOS_COLLECTION).doc('mail')
  const existingSnap = await docRef.get()
  const existing = existingSnap.exists ? existingSnap.data() : {}

  const cleanUser = sanitizeSecretInput(inputUser)
  const cleanPass = sanitizeSecretInput(inputPass)

  const updateData = {
    gmailUser: clearCredentials ? '' : cleanUser || existing.gmailUser || '',
    gmailAppPassword: clearCredentials ? '' : cleanPass || existing.gmailAppPassword || '',
    remitenteNombre: String(remitenteNombre || 'Club Los Pinos').trim() || 'Club Los Pinos',
    smtpHost: String(smtpHost || 'smtp.gmail.com').trim() || 'smtp.gmail.com',
    smtpPort: Number(smtpPort || 465) || 465,
    habilitado: Boolean(habilitado),
    updatedByUid: admin.uid,
    updatedByEmail: admin.email,
    updatedAt: FieldValue.serverTimestamp()
  }

  await docRef.set(updateData, { merge: true })
  invalidateSecretCache('mail')

  const mailCfg = await getEffectiveMailConfig(true)
  return res.status(200).json({
    ok: true,
    mail: {
      configurado: Boolean(mailCfg.user && mailCfg.pass),
      activo: mailCfg.activo,
      habilitado: mailCfg.habilitado,
      fuente: mailCfg.fuente,
      gmailUser: mailCfg.user,
      passwordEnmascarado: maskSecret(mailCfg.pass),
      remitenteNombre: mailCfg.remitenteNombre,
      smtpHost: mailCfg.smtpHost,
      smtpPort: mailCfg.smtpPort,
      updatedByEmail: admin.email,
      updatedAt: new Date().toISOString()
    }
  })
}

async function handleAdminTestMail(req, res) {
  const admin = await requireAdminCaller(req, res)
  if (!admin) return

  const mailCfg = await getEffectiveMailConfig(true)
  const user = sanitizeSecretInput(req.body?.gmailUser) || mailCfg.user
  const pass = sanitizeSecretInput(req.body?.gmailAppPassword) || mailCfg.pass
  const host = String(req.body?.smtpHost || mailCfg.smtpHost || 'smtp.gmail.com').trim()
  const port = Number(req.body?.smtpPort || mailCfg.smtpPort || 465) || 465
  const remitenteNombre = String(req.body?.remitenteNombre || mailCfg.remitenteNombre || 'Club Los Pinos').trim()
  const testTo = sanitizeSecretInput(req.body?.testTo)

  if (!user || !pass) {
    return res.status(400).json({
      ok: false,
      error: 'Falta usuario Gmail o App Password para probar la conexión SMTP.'
    })
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  })

  try {
    await transporter.verify()
    if (testTo) {
      await transporter.sendMail({
        from: `${remitenteNombre} <${user}>`,
        to: testTo,
        subject: 'Club Los Pinos — Prueba de correo saliente OK',
        text: `La configuración de correo SMTP (${user}) funciona correctamente.`,
        html: `<p><strong>¡Conexión exitosa!</strong></p><p>Este correo confirma que el envío automático desde <strong>${remitenteNombre}</strong> (${user}) funciona correctamente.</p>`
      })
      return res.status(200).json({
        ok: true,
        message: `Conexión SMTP verificada y correo de prueba enviado a ${testTo}.`
      })
    }
    return res.status(200).json({
      ok: true,
      message: `Conexión SMTP verificada correctamente con ${user} (${host}:${port}).`
    })
  } catch (err) {
    return res.status(200).json({
      ok: false,
      message: `Error de conexión SMTP: ${err.message || String(err)}`
    })
  }
}

async function loadTarifasMapServer() {
  const map = { ...DEFAULT_TARIFAS_BASE }
  const snap = await db.collection('tarifas').get()
  for (const docSnap of snap.docs) {
    const data = docSnap.data()
    if (data?.codigo) {
      map[data.codigo] = {
        ...map[data.codigo],
        ...data,
        montoBase: Number(data.montoBase ?? 0),
        montoAdicional: Number(data.montoAdicional ?? 0)
      }
    }
  }
  return map
}

async function resolveSocioForBilling({ dni = '', uid = '' }) {
  let socio = null
  if (uid) {
    const snap = await db.collection('socios').where('uid', '==', uid).limit(1).get()
    if (!snap.empty) {
      socio = { id: snap.docs[0].id, ...snap.docs[0].data() }
    }
  } else if (dni) {
    const clean = normalizeDni(dni)
    const snap = await db.collection('socios').where('dni', '==', clean).limit(1).get()
    if (!snap.empty) {
      socio = { id: snap.docs[0].id, ...snap.docs[0].data() }
    }
  }

  if (!socio || socio.estado === 'rechazado' || socio.estado === 'baja') {
    return null
  }

  let billingSocio = socio
  let consultadoComoAsociado = false

  if (socio.grupoFamiliarId && socio.grupoFamiliarRol === 'asociado' && socio.grupoFamiliarTitularId) {
    const titularSnap = await db.collection('socios').doc(socio.grupoFamiliarTitularId).get()
    if (titularSnap.exists) {
      billingSocio = { id: titularSnap.id, ...titularSnap.data() }
      consultadoComoAsociado = true
    }
  }

  return { socio, billingSocio, consultadoComoAsociado }
}

async function loadCuotasPendientesSocio(billingSocioId, tarifasMap) {
  const snap = await db.collection('cuotas').where('socioId', '==', billingSocioId).get()
  const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
  const pendientes = sortPendientesFifo(all).map((c) => {
    const montoVigente = calcularMontoCuotaVigenteServer(c, tarifasMap)
    return {
      ...c,
      montoVigente
    }
  })
  return { all, pendientes }
}

async function handleGetPublicoByDni(req, res, rawDni) {
  const ip = getClientIp(req)
  const ipCheck = rateLimitIp(`pub:ip:${ip}`)
  if (!ipCheck.allowed) {
    res.set('Retry-After', String(ipCheck.retryAfterSeconds))
    return res.status(429).json({ error: 'Demasiadas consultas. Esperá unos segundos e intentá de nuevo.' })
  }

  const cleanDni = normalizeDni(rawDni)
  if (!isValidDni(cleanDni)) {
    return res.status(400).json({ error: 'Ingresá un DNI válido (solo números, entre 6 y 10 dígitos).' })
  }

  const dniCheck = rateLimitDni(`pub:dni:${cleanDni}`)
  if (!dniCheck.allowed) {
    res.set('Retry-After', String(dniCheck.retryAfterSeconds))
    return res.status(429).json({ error: 'Demasiadas consultas para este DNI. Intentá nuevamente en un minuto.' })
  }

  const [resolved, mpCfg] = await Promise.all([
    resolveSocioForBilling({ dni: cleanDni }),
    getEffectiveMpConfig()
  ])
  if (!resolved) {
    return res.status(404).json({ error: 'No encontramos un socio activo con ese DNI.' })
  }

  const { socio, billingSocio, consultadoComoAsociado } = resolved
  const tarifasMap = await loadTarifasMapServer()
  const { pendientes } = await loadCuotasPendientesSocio(billingSocio.id, tarifasMap)

  const cuotasPublicas = pendientes.map((c) => ({
    id: c.id,
    periodo: c.periodo,
    tarifaCodigo: c.tarifaCodigo || '',
    tarifaNombre: c.tarifaNombre || c.tarifaCodigo || 'Cuota Club Los Pinos',
    esGrupoFamiliar: Boolean(c.esGrupoFamiliar),
    montoOriginal: Number(c.montoOriginal || 0),
    montoVigente: Number(c.montoVigente || 0)
  }))

  const totalPendiente = cuotasPublicas.reduce((acc, c) => acc + c.montoVigente, 0)

  return res.status(200).json({
    ok: true,
    mpHabilitado: mpCfg.activo,
    socio: {
      nombre: socio.nombre || '',
      apellido: socio.apellido || '',
      codigo: socio.codigo || '',
      dni: socio.dni || cleanDni,
      actividadId: socio.actividadId || '',
      esGrupoFamiliar: Boolean(billingSocio.grupoFamiliarId),
      consultadoComoAsociado,
      titularNombre: consultadoComoAsociado
        ? `${billingSocio.apellido || ''}, ${billingSocio.nombre || ''}`.trim()
        : ''
    },
    cuotasPendientes: cuotasPublicas,
    totalPendiente
  })
}

async function handleCreatePreference(req, res) {
  const ip = getClientIp(req)
  const ipCheck = rateLimitIp(`pref:ip:${ip}`)
  if (!ipCheck.allowed) {
    res.set('Retry-After', String(ipCheck.retryAfterSeconds))
    return res.status(429).json({ error: 'Demasiados intentos de pago. Esperá un momento.' })
  }

  const mpCfg = await getEffectiveMpConfig()
  const mpToken = mpCfg.token
  if (!mpToken) {
    return res.status(503).json({
      error: 'Mercado Pago no está habilitado o todavía no tiene un MP_ACCESS_TOKEN configurado.'
    })
  }

  const { dni = '', cuotaIds = [], origen = 'PUBLICO' } = req.body || {}
  let authUid = ''
  const authHeader = String(req.headers.authorization || '')
  if (authHeader.startsWith('Bearer ')) {
    try {
      const decoded = await adminAuth.verifyIdToken(authHeader.slice(7).trim())
      authUid = decoded.uid
    } catch {
      return res.status(401).json({ error: 'Sesión inválida o expirada. Volvé a iniciar sesión.' })
    }
  }

  if (!authUid && !isValidDni(dni)) {
    return res.status(400).json({ error: 'Indicá un DNI válido o iniciá sesión para pagar.' })
  }

  const resolved = await resolveSocioForBilling({
    uid: authUid,
    dni: authUid ? '' : normalizeDni(dni)
  })
  if (!resolved) {
    return res.status(404).json({ error: 'No encontramos una cuenta activa para procesar el pago.' })
  }

  const { socio, billingSocio } = resolved
  const tarifasMap = await loadTarifasMapServer()
  const { all } = await loadCuotasPendientesSocio(billingSocio.id, tarifasMap)

  const fifoCheck = validateFifoSelection(all, cuotaIds)
  if (!fifoCheck.valid) {
    const status = fifoCheck.code === 'EMPTY' || fifoCheck.code === 'DUPLICATE' ? 400 : 409
    return res.status(status).json({ error: fifoCheck.message, code: fifoCheck.code })
  }

  const cuotasSeleccionadas = fifoCheck.selectedCuotas.map((c) => ({
    id: c.id,
    periodo: c.periodo,
    tarifaCodigo: c.tarifaCodigo || '',
    tarifaNombre: c.tarifaNombre || c.tarifaCodigo || 'Cuota Club Los Pinos',
    montoOriginal: Number(c.montoOriginal || 0),
    montoVigente: calcularMontoCuotaVigenteServer(c, tarifasMap)
  }))
  const montoTotal = cuotasSeleccionadas.reduce((acc, c) => acc + c.montoVigente, 0)
  if (montoTotal <= 0) {
    return res.status(400).json({ error: 'El monto a pagar debe ser mayor a cero.' })
  }

  const intentoId = `int_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`
  const backPath =
    String(origen).toUpperCase() === 'DASHBOARD'
      ? '/dashboard'
      : `/pagar/${encodeURIComponent(socio.dni || billingSocio.dni || '')}`

  const intentoRef = db.collection('pagos_intentos').doc(intentoId)
  const intentoDoc = {
    intentoId,
    socioId: billingSocio.id,
    socioUid: billingSocio.uid || '',
    socioDni: billingSocio.dni || socio.dni || '',
    socioNombre: `${billingSocio.apellido || ''}, ${billingSocio.nombre || ''}`.trim(),
    socioCodigo: billingSocio.codigo || '',
    socioEmail: billingSocio.mail || '',
    esGrupoFamiliar: Boolean(billingSocio.grupoFamiliarId),
    cuotaIds: cuotasSeleccionadas.map((c) => c.id),
    cuotasDetalle: cuotasSeleccionadas,
    montoTotal,
    estado: 'PENDIENTE',
    preferenceId: '',
    initPoint: '',
    mpPaymentId: '',
    comprobantesCodigos: [],
    origen: String(origen || 'PUBLICO').toUpperCase(),
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  }

  await intentoRef.set(intentoDoc)

  const mpPayload = buildMercadoPagoPreferencePayload({
    intentoId,
    socio: billingSocio,
    cuotasSeleccionadas,
    montoTotal,
    publicOrigin: PUBLIC_ORIGIN,
    notificationUrl: `${PUBLIC_ORIGIN}/api/pagos/webhook`,
    backPath
  })

  try {
    const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mpToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(mpPayload)
    })
    const mpJson = await mpRes.json()
    const checkoutUrl =
      mpToken.startsWith('TEST-') && mpJson?.sandbox_init_point
        ? String(mpJson.sandbox_init_point)
        : String(mpJson?.init_point || '')

    if (!mpRes.ok || !checkoutUrl) {
      const mpDetail = mpJson?.message || mpJson?.error || `HTTP ${mpRes.status}`
      console.error(
        'Error creando preferencia MP:',
        JSON.stringify({
          httpStatus: mpRes.status,
          mpDetail,
          mpError: mpJson?.error || '',
          tokenPrefix: mpToken.slice(0, 7),
          tokenSegments: mpToken.split('-').length
        })
      )
      await intentoRef.update({
        estado: 'ERROR',
        errorDetalle: mpDetail,
        errorHttpStatus: mpRes.status,
        updatedAt: FieldValue.serverTimestamp()
      })
      return res.status(502).json({
        error: `No se pudo generar la preferencia de pago en Mercado Pago (${mpRes.status}: ${mpDetail}).`
      })
    }

    await intentoRef.update({
      preferenceId: String(mpJson.id || ''),
      initPoint: checkoutUrl,
      sandboxInitPoint: String(mpJson.sandbox_init_point || ''),
      updatedAt: FieldValue.serverTimestamp()
    })

    return res.status(200).json({
      ok: true,
      intentoId,
      preferenceId: mpJson.id,
      initPoint: checkoutUrl,
      montoTotal
    })
  } catch (err) {
    await intentoRef.update({
      estado: 'ERROR',
      errorDetalle: err.message || String(err),
      updatedAt: FieldValue.serverTimestamp()
    })
    return res.status(502).json({ error: 'Error de conexión con Mercado Pago.' })
  }
}

async function handleGetIntento(req, res, intentoId) {
  const cleanId = String(intentoId || '').trim()
  if (!cleanId) {
    return res.status(400).json({ error: 'Falta el identificador del intento de pago.' })
  }

  const snap = await db.collection('pagos_intentos').doc(cleanId).get()
  if (!snap.exists) {
    return res.status(404).json({ error: 'No se encontró el intento de pago consultado.' })
  }

  const data = snap.data()
  const comprobantes = []
  if (data.estado === 'APROBADO' && Array.isArray(data.comprobantesCodigos)) {
    for (const codigo of data.comprobantesCodigos) {
      const compSnap = await db.collection('comprobantes').doc(codigo).get()
      if (compSnap.exists) {
        comprobantes.push({ id: compSnap.id, ...compSnap.data() })
      }
    }
  }

  return res.status(200).json({
    ok: true,
    intento: {
      intentoId: data.intentoId,
      estado: data.estado,
      montoTotal: Number(data.montoTotal || 0),
      socioNombre: data.socioNombre || '',
      socioCodigo: data.socioCodigo || '',
      cuotasDetalle: data.cuotasDetalle || [],
      mpPaymentId: data.mpPaymentId || '',
      comprobantesCodigos: data.comprobantesCodigos || []
    },
    comprobantes
  })
}

async function handleWebhook(req, res) {
  const mpCfg = await getEffectiveMpConfig()
  const mpToken = mpCfg.rawToken
  if (!mpToken) {
    return res.status(503).json({ error: 'MP_ACCESS_TOKEN no configurado.' })
  }

  const topic = String(req.body?.type || req.body?.topic || req.query?.type || req.query?.topic || '').toLowerCase()
  const paymentId = String(
    req.body?.data?.id || req.query?.['data.id'] || req.query?.id || ''
  ).trim()

  if (!paymentId || (topic && topic !== 'payment')) {
    return res.status(200).json({ ok: true, ignored: true })
  }

  const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Bearer ${mpToken}` }
  })
  if (!mpRes.ok) {
    return res.status(502).json({ error: 'No se pudo consultar el pago en Mercado Pago.' })
  }
  const payment = await mpRes.json()
  const parsedRef = parseExternalReference(payment.external_reference)
  if (!parsedRef.valid) {
    return res.status(200).json({ ok: true, ignored: true, reason: 'EXTERNAL_REFERENCE_NOT_CLP' })
  }

  const intentoRef = db.collection('pagos_intentos').doc(parsedRef.intentoId)
  const processedRef = db.collection('pagos_mp_procesados').doc(paymentId)
  const counterRef = db.collection('contadores').doc('comprobantes')

  let mailPayloadToSend = null

  const txResult = await db.runTransaction(async (tx) => {
    const [processedSnap, intentoSnap, counterSnap] = await Promise.all([
      tx.get(processedRef),
      tx.get(intentoRef),
      tx.get(counterRef)
    ])

    if (!intentoSnap.exists) {
      return { action: 'IGNORE', reason: 'INTENTO_NOT_FOUND' }
    }
    const intento = intentoSnap.data()
    const decision = evaluateWebhookPayment({
      payment,
      intento,
      alreadyProcessed: processedSnap.exists
    })

    if (decision.action === 'NOOP_REPLAY' || decision.action === 'KEEP_PENDING' || decision.action === 'IGNORE') {
      return decision
    }

    if (decision.action === 'REJECT') {
      tx.update(intentoRef, {
        estado: 'RECHAZADO',
        mpPaymentId: paymentId,
        mpStatusDetail: decision.statusDetail || '',
        updatedAt: FieldValue.serverTimestamp()
      })
      return decision
    }

    if (decision.action === 'ERROR') {
      tx.update(intentoRef, {
        estado: 'ERROR',
        mpPaymentId: paymentId,
        errorDetalle: decision.reason,
        updatedAt: FieldValue.serverTimestamp()
      })
      return decision
    }

    const cuotasDetalle = Array.isArray(intento.cuotasDetalle) ? intento.cuotasDetalle : []
    const cuotaRefs = cuotasDetalle.map((c) => db.collection('cuotas').doc(String(c.id)))
    const cuotaSnaps = await Promise.all(cuotaRefs.map((ref) => tx.get(ref)))

    const fechaPago = getLocalDateStringAR()
    const anioActual = new Date().getFullYear()
    let seq = counterSnap.exists ? Number(counterSnap.data().ultimoNumero || 0) : 0
    const comprobantesGenerados = []

    for (let i = 0; i < cuotasDetalle.length; i += 1) {
      const item = cuotasDetalle[i]
      const cuotaSnap = cuotaSnaps[i]
      if (!cuotaSnap.exists || cuotaSnap.data().estado !== 'pendiente') {
        continue
      }

      seq += 1
      const numeroRecibo = formatNumeroReciboServer(seq)
      const codigo = generateComprobanteCodeServer(anioActual)

      const compData = {
        codigo,
        numeroRecibo,
        estado: 'valido',
        cuotaId: String(item.id),
        periodo: item.periodo || '',
        socioId: intento.socioId || '',
        socioUid: intento.socioUid || '',
        socioNombre: intento.socioNombre || '',
        socioDni: intento.socioDni || '',
        socioCodigo: intento.socioCodigo || '',
        socioEmail: intento.socioEmail || '',
        tarifaCodigo: item.tarifaCodigo || '',
        tarifaNombre: item.tarifaNombre || '',
        montoPagado: Number(item.montoVigente || 0),
        metodoPago: 'MERCADO_PAGO',
        fechaPago,
        cajeroUid: 'mercado_pago',
        cajeroNombre: 'Mercado Pago (Online)',
        mpPaymentId: paymentId,
        emitidoAt: FieldValue.serverTimestamp()
      }

      tx.set(db.collection('comprobantes').doc(codigo), compData)
      tx.update(cuotaRefs[i], {
        estado: 'pagada',
        metodoPago: 'MERCADO_PAGO',
        montoPagado: Number(item.montoVigente || 0),
        fechaPago,
        cajeroUid: 'mercado_pago',
        cajeroNombre: 'Mercado Pago (Online)',
        mpPaymentId: paymentId,
        comprobanteCodigo: codigo,
        numeroRecibo,
        updatedAt: FieldValue.serverTimestamp()
      })
      comprobantesGenerados.push(compData)
    }

    tx.set(
      counterRef,
      { ultimoNumero: seq, updatedAt: FieldValue.serverTimestamp() },
      { merge: true }
    )
    tx.set(processedRef, {
      mpPaymentId: paymentId,
      intentoId: intento.intentoId,
      socioId: intento.socioId,
      monto: Number(intento.montoTotal || 0),
      processedAt: FieldValue.serverTimestamp()
    })
    tx.update(intentoRef, {
      estado: 'APROBADO',
      mpPaymentId: paymentId,
      comprobantesCodigos: comprobantesGenerados.map((c) => c.codigo),
      updatedAt: FieldValue.serverTimestamp()
    })

    if (intento.socioEmail && comprobantesGenerados.length > 0) {
      const lineas = comprobantesGenerados
        .map(
          (c) =>
            `<li><strong>Período ${c.periodo}</strong> — Recibo ${c.numeroRecibo} — Código: <code>${c.codigo}</code> — Importe: $${c.montoPagado.toLocaleString('es-AR')}</li>`
        )
        .join('')
      mailPayloadToSend = {
        to: [intento.socioEmail],
        message: {
          subject: `Club Los Pinos — Pago acreditado por Mercado Pago (${comprobantesGenerados.map((c) => c.numeroRecibo).join(', ')})`,
          html: `<p>Hola ${intento.socioNombre},</p><p>Confirmamos la acreditación de tu pago online mediante <strong>Mercado Pago</strong> (Operación #${paymentId}):</p><ul>${lineas}</ul><p>Total acreditado: <strong>$${Number(intento.montoTotal || 0).toLocaleString('es-AR')}</strong>.</p><p>Club Los Pinos • Tesorería</p>`
        },
        createdAt: FieldValue.serverTimestamp()
      }
    }

    return { action: 'APPROVE', count: comprobantesGenerados.length }
  })

  if (mailPayloadToSend) {
    await db.collection('mail').add(mailPayloadToSend)
  }

  return res.status(200).json({ ok: true, result: txResult.action })
}

/**
 * API HTTP de Pagos Online (Mercado Pago Checkout Pro, Consulta Pública por DNI
 * y Panel Admin de Integraciones). Montada en `/api/pagos/**`.
 */
export const pagosApi = onRequest(
  {
    region: 'us-central1',
    cors: true,
    secrets: [mpAccessToken, gmailUser, gmailAppPassword]
  },
  async (req, res) => {
    try {
      const rawPath = String(req.path || '/').replace(/^\/api\/pagos/, '') || '/'

      if (req.method === 'GET') {
        if (rawPath === '/admin/integraciones' || rawPath === '/admin/integraciones/') {
          return await handleAdminGetIntegraciones(req, res)
        }
        const pubMatch = rawPath.match(/^\/publico\/([^/]+)\/?$/)
        if (pubMatch) {
          return await handleGetPublicoByDni(req, res, decodeURIComponent(pubMatch[1]))
        }
        const intMatch = rawPath.match(/^\/intento\/([^/]+)\/?$/)
        if (intMatch) {
          return await handleGetIntento(req, res, decodeURIComponent(intMatch[1]))
        }
      }

      if (req.method === 'POST') {
        if (rawPath === '/admin/mercadopago' || rawPath === '/admin/mercadopago/') {
          return await handleAdminSaveMercadoPago(req, res)
        }
        if (rawPath === '/admin/mercadopago/test' || rawPath === '/admin/mercadopago/test/') {
          return await handleAdminTestMercadoPago(req, res)
        }
        if (rawPath === '/admin/mail' || rawPath === '/admin/mail/') {
          return await handleAdminSaveMail(req, res)
        }
        if (rawPath === '/admin/mail/test' || rawPath === '/admin/mail/test/') {
          return await handleAdminTestMail(req, res)
        }
        if (rawPath === '/preference' || rawPath === '/preference/') {
          return await handleCreatePreference(req, res)
        }
        if (rawPath === '/webhook' || rawPath === '/webhook/') {
          return await handleWebhook(req, res)
        }
      }

      return res.status(404).json({ error: 'Endpoint de pagos no encontrado.' })
    } catch (err) {
      console.error('Error en pagosApi:', err)
      return res.status(500).json({ error: 'Error interno al procesar la solicitud.' })
    }
  }
)

/**
 * Se dispara automáticamente al crearse un documento en la colección `mail`.
 * Usa primero las credenciales configuradas por el admin en `config_secretos/mail`
 * y hace fallback automático a GMAIL_USER / GMAIL_APP_PASSWORD de Secret Manager.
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

    const mailCfg = await getEffectiveMailConfig(true)
    if (!mailCfg.activo) {
      await snap.ref.update({
        delivery: {
          state: 'ERROR',
          error: 'Envío de correo deshabilitado o sin credenciales SMTP configuradas.',
          endTime: FieldValue.serverTimestamp()
        }
      })
      return
    }

    const transporter = nodemailer.createTransport({
      host: mailCfg.smtpHost,
      port: mailCfg.smtpPort,
      secure: mailCfg.smtpPort === 465,
      auth: { user: mailCfg.user, pass: mailCfg.pass }
    })

    try {
      const info = await transporter.sendMail({
        from: `${mailCfg.remitenteNombre} <${mailCfg.user}>`,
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
