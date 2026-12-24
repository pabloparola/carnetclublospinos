import { SocioService } from '@/modules/carnet/services/SocioService'
import {
  getCategoriasDeporte,
  isSocioElegibleDeporte,
  sortSociosAlfabeticamente
} from '../utils/categorizacion'

export class ManagerDeporteService {
  static async listSociosPorDeporte(deporte) {
    const dep = String(deporte || '').trim().toUpperCase()
    const all = await SocioService.list()
    const filtered = all.filter(
      (s) => isSocioElegibleDeporte(s) && String(s.actividadId || '').trim().toUpperCase() === dep
    )
    return sortSociosAlfabeticamente(filtered)
  }

  /**
   * Permite al manager cambiar manualmente la categoría de un jugador y habilitarlo/deshabilitarlo.
   * Respeta la regla de firestore.rules que limita al manager a ['categoria', 'categoriasHabilitadas', 'actividadId'].
   */
  static async actualizarCategoriaYHabilitacion(socio, { categoria, habilitado }) {
    if (!isSocioElegibleDeporte(socio)) {
      throw new Error('Este socio no está habilitado para actividades deportivas (ej. Colaborador).')
    }
    const deporte = String(socio.actividadId || '').trim().toUpperCase()
    const validCategories = getCategoriasDeporte(deporte)
    const cleanCat = String(categoria || '').trim()
    if (cleanCat && !validCategories.includes(cleanCat)) {
      throw new Error(`La categoría "${cleanCat}" no corresponde al deporte ${deporte}.`)
    }

    const categoriasHabilitadas = habilitado && cleanCat ? [cleanCat] : []
    return SocioService.update(socio.id, {
      categoria: cleanCat,
      categoriasHabilitadas
    })
  }
}
