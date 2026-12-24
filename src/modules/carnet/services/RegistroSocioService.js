import { auth } from '@/firebase'
import {
  createUserWithEmailAndPassword,
  sendEmailVerification
} from 'firebase/auth'
import { Socio } from '../models/Socio'
import { SocioService } from './SocioService'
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
    if (!dni || !mail || !password || !nombre) {
      throw new Error('Faltan datos obligatorios para registrar al socio')
    }

    // 1) Crear usuario en Firebase Auth
    const userCredential = await createUserWithEmailAndPassword(auth, mail, password)
    const user = userCredential.user

    // 2) Enviar verificación de email (mailVerificado será false hasta que el usuario confirme)
    try {
      const origin = window.location?.origin ?? 'https://carnetclublospinos.web.app'
      await sendEmailVerification(user, {
        url: `${origin}/dashboard`,
        handleCodeInApp: true
      })
    } catch (e) {
      // No bloqueamos el registro si falla el envío del email,
      // pero se podría loguear para diagnóstico.
      console.warn('No se pudo enviar el email de verificación', e)
    }

    // 3) Crear documento de socio en Firestore
    //    IMPORTANTE: no asignar `codigo` aquí. Según la política del proyecto,
    //    el código de socio lo establece un usuario administrativo al aprobarlo.
    const cleanActividad = String(actividadId || '').trim().toUpperCase()
    const actividadMeta = getActividadMeta(cleanActividad)

    const socio = new Socio({
      nombre,
      apellido,
      dni,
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

    const created = await SocioService.create(socio)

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

