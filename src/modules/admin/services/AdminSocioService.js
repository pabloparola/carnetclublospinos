import { db } from '@/firebase'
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
import { SocioService } from '@/modules/carnet/services/SocioService'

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

    const payload = {
      nombre,
      apellido: String(data?.apellido || '').trim().toUpperCase(),
      dni: String(data?.dni || '').trim(),
      nacimiento: data?.nacimiento || '',
      mail: String(data?.mail || '').trim(),
      telefono: String(data?.telefono || '').trim(),
      actividadId: String(data?.actividadId || '').trim(),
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

    return SocioService.getById(socioId)
  }

  static async eliminarSocio(socioId) {
    await SocioService.delete(socioId)
  }
}
