export class Socio {
  constructor({
    id = null,
    // Identificadores
    codigo = '',

    // Datos personales
    nombre = '',
    apellido = '',
    dni = '',
    nacimiento = null,

    // Contacto
    mail = '',
    mailVerificado = false,
    telefono = '',

    // Foto de carnet
    foto = '',
    fotoAprobada = '',

    // Actividad / estado / plan de pago / grupo familiar
    actividadId = '',
    estado = 'activo',
    planPago = 'EFECTIVO_TRANSFERENCIA',
    grupoFamiliarId = '',
    grupoFamiliarRol = '',
    grupoFamiliarTitularId = '',

    // Autenticación
    uid = '',
    password = '',

    // Rol / perfil dentro del sistema (socio, admin, manager, etc.)
    rol = 'socio',

    ...rest
  } = {}) {
    this.id = id
    this.codigo = codigo

    this.nombre = String(nombre || '').trim().toUpperCase()
    this.apellido = String(apellido || '').trim().toUpperCase()
    this.dni = dni
    this.nacimiento = nacimiento

    this.mail = mail
    this.mailVerificado = mailVerificado
    this.telefono = telefono

    this.foto = foto
    this.fotoAprobada = fotoAprobada

    this.actividadId = actividadId
    this.estado = estado
    this.planPago = planPago || 'EFECTIVO_TRANSFERENCIA'
    this.grupoFamiliarId = grupoFamiliarId || ''
    this.grupoFamiliarRol = grupoFamiliarRol || ''
    this.grupoFamiliarTitularId = grupoFamiliarTitularId || ''

    this.uid = uid
    this.password = password

    this.rol = rol

    Object.assign(this, rest)
  }

  static fromFirestore(docSnap) {
    if (!docSnap.exists()) return null
    const data = docSnap.data()
    return new Socio({
      id: docSnap.id,
      ...data
    })
  }

  toFirestore() {
    const { id, ...plain } = this
    return plain
  }
}

