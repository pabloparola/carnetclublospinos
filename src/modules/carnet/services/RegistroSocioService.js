import { auth } from '@/firebase'
import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendEmailVerification
} from 'firebase/auth'
import { Socio } from '../models/Socio'
import { SocioService } from './SocioService'
import { DniRegistryService, normalizeDni } from './DniRegistryService'
import { getActividadMeta } from '../constants/actividades'
import { MailService } from '@/services/mail/MailService'
import { UserAccessService } from '@/services/auth/UserAccessService'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '@/firebase'

const sociosCollection = collection(db, 'socios')

export class RegistroSocioService {
  /**
   * Busca un socio por DNI en la colección `socios`.
   * Devuelve la primera coincidencia o null.
   */
  static async findByDni(dni) {
    const q = query(sociosCollection, where('dni', '==', dni))
    const snapshot = await getDocs(q)
    if (snapshot.empty) return null
    const docSnap = snapshot.docs[0]
    return Socio.fromFirestore(docSnap)
  }

  /**
   * Genera un código de socio sencillo y único basado en el DNI.
   * POLÍTICA ACTUAL: el código real será asignado luego por un usuario administrativo
   * al aprobar al socio, por lo que este helper no se usa en el flujo de registro.
   */
  static generateCodigoFromDni(dni) {
    if (!dni) return ''
    return `SOC-${dni}`
  }

  /**
   * Registra un nuevo socio:
   * 1) Crea el usuario en Firebase Auth con mail/password.
   * 2) Envía mail de verificación.
   * 3) Crea el documento en `socios` enlazado por `uid`.
   *
   * IMPORTANTE: No se guarda el password en Firestore.
   */
  static async registrarSocio({
    dni,
    nombre,
    apellido,
    nacimiento,
    mail,
    password,
    telefono = '',
    actividadId = '',
    foto = '',
    ...rest
  }) {
    const cleanDni = normalizeDni(dni)
    if (!cleanDni || !mail || !password || !nombre) {
      throw new Error('Faltan datos obligatorios para registrar al socio')
    }

    // 0) Verificar unicidad de DNI antes de crear credencial en Auth
    const dniTaken = await DniRegistryService.exists(cleanDni)
    if (dniTaken) {
      throw new Error('Ya existe un socio registrado con ese DNI. Si ya tenés cuenta, ingresá con tu email.')
    }

    // 1) Crear usuario en Firebase Auth
    const userCredential = await createUserWithEmailAndPassword(auth, mail, password)
    const user = userCredential.user

    // 2) Enviar verificación de email (mailVerificado será false hasta que el usuario confirme)
    try {
      const origin = window.location?.origin ?? 'https://carnet-club-los-pinos.web.app'
      await sendEmailVerification(user, {
        url: `${origin}/dashboard`,
        handleCodeInApp: true
      })
    } catch (e) {
      console.warn('No se pudo enviar el email de verificación', e)
    }

    // 3) Crear documento de socio en Firestore con rollback en Auth si falla
    const cleanActividad = String(actividadId || '').trim().toUpperCase()
    const actividadMeta = getActividadMeta(cleanActividad)

    const socio = new Socio({
      nombre,
      apellido,
      dni: cleanDni,
      nacimiento,
      mail,
      mailVerificado: user.emailVerified ?? false,
      telefono,
      actividadId: cleanActividad,
      permiteDeporte: actividadMeta ? actividadMeta.permiteDeporte : true,
      cobraCuota: actividadMeta ? actividadMeta.cobraCuota : true,
      // Estado inicial sugerido: pendiente de aprobación administrativa
      estado: 'pendiente_aprobacion',
      uid: user.uid,
      password: '', // Nunca guardamos el password en claro
      rol: 'socio',
      foto,
      fotoAprobada: '',
      ...rest
    })

    let created
    try {
      created = await SocioService.create(socio)
    } catch (firestoreErr) {
      try {
        await deleteUser(user)
      } catch (rollbackErr) {
        console.warn('No se pudo revertir la cuenta en Firebase Auth tras error de Firestore', rollbackErr)
      }
      throw firestoreErr
    }

    // 3a) Reservar índice único de DNI
    try {
      await DniRegistryService.reserve(cleanDni, { socioId: created.id, uid: user.uid })
    } catch (e) {
      console.warn('No se pudo reservar el índice de DNI', e)
    }

    // 3b) Crear perfil base de acceso (`usuarios/{uid}`) con rol 'socio'
    try {
      await UserAccessService.ensureSocioProfile({
        uid: user.uid,
        mail,
        nombre: `${created.nombre} ${created.apellido}`.trim(),
        socioId: created.id
      })
    } catch (e) {
      console.warn('No se pudo crear el perfil base en usuarios/{uid}', e)
    }

    // 4) Encolar correo de bienvenida desde template editable en Firestore
    try {
      await MailService.sendRegistroSocioEmail(created)
    } catch (e) {
      console.warn('No se pudo encolar el email de bienvenida desde template', e)
    }

    return { user, socio: created }
  }
}

