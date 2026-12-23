import { db } from '@/firebase'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { SocioService } from '@/modules/carnet/services/SocioService'

const sociosCollection = collection(db, 'socios')

export class AdminSocioService {
  static async listSocios() {
    return SocioService.list()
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
      throw new Error('Debés ingresar un código de socio único para aprobar la registración.')
    }
    const available = await this.isCodigoAvailable(clean, socioId)
    if (!available) {
      throw new Error(`El código "${clean}" ya está asignado a otro socio.`)
    }
    return SocioService.update(socioId, {
      codigo: clean,
      estado: 'activo',
      motivoRechazo: ''
    })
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
}
