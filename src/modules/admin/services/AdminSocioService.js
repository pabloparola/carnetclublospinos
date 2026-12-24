import { db, firebaseConfig } from '@/firebase'
import { deleteApp, initializeApp } from 'firebase/app'
import { createUserWithEmailAndPassword, getAuth, sendEmailVerification, signOut } from 'firebase/auth'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where
} from 'firebase/firestore'
import { Socio } from '@/modules/carnet/models/Socio'
import { SocioService } from '@/modules/carnet/services/SocioService'
import { DniRegistryService, normalizeDni } from '@/modules/carnet/services/DniRegistryService'
import { getActividadMeta } from '@/modules/carnet/constants/actividades'
import { normalizePlanPago } from '@/modules/caja/utils/cuotasCalculator'
import { CuotaService } from '@/modules/caja/services/CuotaService'
import { TarifaService } from '@/modules/caja/services/TarifaService'
import { MailService } from '@/services/mail/MailService'

const sociosCollection = collection(db, 'socios')
const contadorSociosRef = doc(db, 'contadores', 'socios')
export const INITIAL_SOCIO_NUMBER = 1000

export class AdminSocioService {
  static async listSocios() {
    return SocioService.list()
  }

  /**
   * Devuelve el próximo número de socio sugerido (arrancando en 1000)
   * leyendo el numerador en `contadores/socios` y verificando códigos existentes.
   */
  static async getSiguienteNumero(sociosList = null) {
    let base = INITIAL_SOCIO_NUMBER
    const snap = await getDoc(contadorSociosRef)
    if (snap.exists()) {
      const data = snap.data()
      const stored = Number(data?.siguienteNumero)
      if (Number.isInteger(stored) && stored >= INITIAL_SOCIO_NUMBER) {
        base = stored
      }
    }

    const list = sociosList ?? (await this.listSocios())
    let maxExisting = base - 1
    for (const s of list) {
      const n = Number(String(s.codigo || '').trim())
      if (Number.isInteger(n) && n >= INITIAL_SOCIO_NUMBER && n > maxExisting) {
        maxExisting = n
      }
    }

    return Math.max(base, maxExisting + 1)
  }

  static async isCodigoAvailable(codigo, excludeSocioId = null) {
    const clean = String(codigo || '').trim()
    if (!clean) return false
    const q = query(sociosCollection, where('codigo', '==', clean))
    const snapshot = await getDocs(q)
    if (snapshot.empty) return true
    return snapshot.docs.every((d) => d.id === excludeSocioId)
  }

  static async aprobarRegistro(socioId, codigo) {
    const clean = String(codigo || '').trim()
    if (!clean) {
      throw new Error('Debés ingresar un número/código de socio único para aprobar la registración.')
    }
    const available = await this.isCodigoAvailable(clean, socioId)
    if (!available) {
      throw new Error(`El número/código "${clean}" ya está asignado a otro socio.`)
    }

    const numericCode = Number(clean)
    const isNumeric = /^\d+$/.test(clean) && Number.isInteger(numericCode) && numericCode >= INITIAL_SOCIO_NUMBER

    await runTransaction(db, async (tx) => {
      const socioRef = doc(db, 'socios', socioId)
      const counterSnap = await tx.get(contadorSociosRef)

      tx.update(socioRef, {
        codigo: clean,
        estado: 'activo',
        motivoRechazo: ''
      })

      if (isNumeric) {
        const currentNext = counterSnap.exists()
          ? Number(counterSnap.data()?.siguienteNumero ?? INITIAL_SOCIO_NUMBER)
          : INITIAL_SOCIO_NUMBER
        const nextValue = Math.max(currentNext, numericCode + 1)
        tx.set(
          contadorSociosRef,
          {
            siguienteNumero: nextValue,
            ultimoNumeroAsignado: numericCode,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        )
      }
    })

    return SocioService.getById(socioId)
  }

  static async rechazarRegistro(socioId, motivo = '') {
    return SocioService.update(socioId, {
      estado: 'rechazado',
      codigo: '',
      motivoRechazo: String(motivo || '').trim()
    })
  }

  static async aprobarFoto(socioId, fotoUrl) {
    if (!fotoUrl) {
      throw new Error('El socio no tiene una foto pendiente para aprobar.')
    }
    return SocioService.update(socioId, {
      fotoAprobada: fotoUrl,
      motivoRechazoFoto: ''
    })
  }

  static async rechazarFoto(socioId, motivo = '') {
    return SocioService.update(socioId, {
      foto: '',
      motivoRechazoFoto: String(motivo || '').trim()
    })
  }

  static async actualizarSocio(socioId, data) {
    const nombre = String(data?.nombre || '').trim().toUpperCase()
    if (!nombre) {
      throw new Error('El nombre del socio no puede estar vacío.')
    }

    const codigo = String(data?.codigo || '').trim()
    if (codigo) {
      const available = await this.isCodigoAvailable(codigo, socioId)
      if (!available) {
        throw new Error(`El número/código "${codigo}" ya está asignado a otro socio.`)
      }
    }

    const existingSocio = await SocioService.getById(socioId)
    const oldDni = normalizeDni(existingSocio?.dni)
    const newDni = normalizeDni(data?.dni)
    if (newDni && newDni !== oldDni) {
      const taken = await DniRegistryService.exists(newDni)
      if (taken) {
        throw new Error(`El DNI "${newDni}" ya se encuentra registrado en otro socio.`)
      }
    }

    const actividadId = String(data?.actividadId || '').trim().toUpperCase()
    const actividadMeta = getActividadMeta(actividadId)
    const oldPlanPago = normalizePlanPago(existingSocio?.planPago)
    const newPlanPago = normalizePlanPago(data?.planPago ?? existingSocio?.planPago)

    const payload = {
      nombre,
      apellido: String(data?.apellido || '').trim().toUpperCase(),
      dni: newDni,
      nacimiento: data?.nacimiento || '',
      mail: String(data?.mail || '').trim(),
      telefono: String(data?.telefono || '').trim(),
      actividadId,
      permiteDeporte: actividadMeta ? actividadMeta.permiteDeporte : true,
      cobraCuota: actividadMeta ? actividadMeta.cobraCuota : true,
      planPago: newPlanPago,
      codigo,
      estado: data?.estado || 'pendiente_aprobacion'
    }

    const numericCode = Number(codigo)
    const isNumeric = /^\d+$/.test(codigo) && Number.isInteger(numericCode) && numericCode >= INITIAL_SOCIO_NUMBER

    await runTransaction(db, async (tx) => {
      const socioRef = doc(db, 'socios', socioId)
      const counterSnap = await tx.get(contadorSociosRef)

      tx.update(socioRef, payload)

      if (isNumeric) {
        const currentNext = counterSnap.exists()
          ? Number(counterSnap.data()?.siguienteNumero ?? INITIAL_SOCIO_NUMBER)
          : INITIAL_SOCIO_NUMBER
        const nextValue = Math.max(currentNext, numericCode + 1)
        tx.set(
          contadorSociosRef,
          {
            siguienteNumero: nextValue,
            ultimoNumeroAsignado: numericCode,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        )
      }
    })

    if (newDni !== oldDni) {
      if (oldDni) await DniRegistryService.release(oldDni)
      if (newDni) await DniRegistryService.reserve(newDni, { socioId, uid: existingSocio?.uid || '' })
    }

    const updatedSocio = await SocioService.getById(socioId)
    if (newPlanPago !== oldPlanPago && updatedSocio) {
      try {
        const tarifasMap = await TarifaService.getTarifasMap()
        await CuotaService.cambiarPlanPagoSocio({
          socio: updatedSocio,
          nuevoPlanPago: newPlanPago,
          tarifasMap,
          skipSocioUpdate: true
        })
      } catch (e) {
        console.warn('No se pudieron migrar las cuotas impagas al nuevo plan', e)
      }
    }

    return updatedSocio
  }

  /**
   * Da de alta un socio desde administración / manager / admin sin cerrar la sesión actual.
   * Si se proporciona email + password, crea la credencial en Firebase Auth usando una app secundaria.
   */
  static async crearSocio(data) {
    const nombre = String(data?.nombre || '').trim().toUpperCase()
    const apellido = String(data?.apellido || '').trim().toUpperCase()
    const dni = normalizeDni(data?.dni)
    const mail = String(data?.mail || '').trim()
    const password = String(data?.password || '').trim()
    const actividadId = String(data?.actividadId || '').trim().toUpperCase()
    const codigo = String(data?.codigo || '').trim()
    const estado = data?.estado || (codigo ? 'activo' : 'pendiente_aprobacion')

    if (!nombre) throw new Error('El nombre del socio es obligatorio.')
    if (!apellido) throw new Error('El apellido del socio es obligatorio.')
    if (!dni) throw new Error('El DNI del socio es obligatorio.')
    if (!actividadId) throw new Error('Debés seleccionar una actividad principal.')
    if (estado === 'activo' && !codigo) {
      throw new Error('Para dar de alta un socio en estado activo debés asignar un número de socio.')
    }
    if (password && !mail) {
      throw new Error('Para crear la cuenta de acceso con contraseña debés indicar un email.')
    }
    if (password && password.length < 6) {
      throw new Error('La contraseña debe tener al menos 6 caracteres.')
    }

    if (codigo) {
      const available = await this.isCodigoAvailable(codigo)
      if (!available) {
        throw new Error(`El número/código "${codigo}" ya está asignado a otro socio.`)
      }
    }

    const dniTaken = await DniRegistryService.exists(dni)
    if (dniTaken) {
      throw new Error(`Ya existe un socio registrado con el DNI "${dni}".`)
    }

    let uid = ''
    if (mail && password) {
      const tempAppName = `socio-creator-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      const secondaryApp = initializeApp(firebaseConfig, tempAppName)
      const secondaryAuth = getAuth(secondaryApp)
      try {
        const cred = await createUserWithEmailAndPassword(secondaryAuth, mail, password)
        uid = cred.user.uid
        try {
          const origin = typeof window !== 'undefined' && window.location?.origin
            ? window.location.origin
            : 'https://carnet-club-los-pinos.web.app'
          await sendEmailVerification(cred.user, {
            url: `${origin}/dashboard`,
            handleCodeInApp: true
          })
        } catch (e) {
          console.warn('No se pudo enviar email de verificación al crear socio desde admin', e)
        }
        await signOut(secondaryAuth)
      } finally {
        await deleteApp(secondaryApp)
      }
    }

    const actividadMeta = getActividadMeta(actividadId)
    const socio = new Socio({
      nombre,
      apellido,
      dni,
      nacimiento: data?.nacimiento || '',
      mail,
      mailVerificado: false,
      telefono: String(data?.telefono || '').trim(),
      actividadId,
      permiteDeporte: actividadMeta ? actividadMeta.permiteDeporte : true,
      cobraCuota: actividadMeta ? actividadMeta.cobraCuota : true,
      planPago: normalizePlanPago(data?.planPago),
      codigo,
      estado,
      uid,
      password: '',
      rol: 'socio',
      foto: '',
      fotoAprobada: ''
    })

    const created = await SocioService.create(socio)

    try {
      await DniRegistryService.reserve(dni, { socioId: created.id, uid })
    } catch (e) {
      console.warn('No se pudo reservar el índice de DNI al crear socio', e)
    }

    const numericCode = Number(codigo)
    const isNumeric = /^\d+$/.test(codigo) && Number.isInteger(numericCode) && numericCode >= INITIAL_SOCIO_NUMBER
    if (isNumeric) {
      await runTransaction(db, async (tx) => {
        const counterSnap = await tx.get(contadorSociosRef)
        const currentNext = counterSnap.exists()
          ? Number(counterSnap.data()?.siguienteNumero ?? INITIAL_SOCIO_NUMBER)
          : INITIAL_SOCIO_NUMBER
        const nextValue = Math.max(currentNext, numericCode + 1)
        tx.set(
          contadorSociosRef,
          {
            siguienteNumero: nextValue,
            ultimoNumeroAsignado: numericCode,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        )
      })
    }

    if (mail) {
      try {
        await MailService.sendRegistroSocioEmail(created)
      } catch (e) {
        console.warn('No se pudo encolar el email de bienvenida', e)
      }
    }

    return created
  }

  static async darDeBajaSocio(socioId, motivo = '') {
    return SocioService.update(socioId, {
      estado: 'baja',
      motivoBaja: String(motivo || '').trim(),
      fechaBaja: serverTimestamp()
    })
  }

  static async eliminarSocio(socioId) {
    const existing = await SocioService.getById(socioId)
    await SocioService.delete(socioId)
    if (existing?.dni) {
      await DniRegistryService.release(existing.dni)
    }
  }
}
