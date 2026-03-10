export class Actividad {
  constructor({
    id = null,

    // Identificadores
    codigo = '',

    // Descripción básica
    nombre = '',
    descripcion = '',

    // Tipo / familia (Rugby, Hockey, Activo, Adherente, etc.)
    tipo = '',

    // Estado de la actividad (activa, inactiva, solo socios antiguos, etc.)
    estado = 'activa',

    // Metadatos adicionales (por ejemplo, si requiere cuota adicional, deporte principal, etc.)
    requiereAdicional = false,
    deportePrincipal = '', // 'Rugby' | 'Hockey' | '' (para adherentes/activos)

    ...rest
  } = {}) {
    this.id = id
    this.codigo = codigo

    this.nombre = nombre
    this.descripcion = descripcion

    this.tipo = tipo
    this.estado = estado

    this.requiereAdicional = requiereAdicional
    this.deportePrincipal = deportePrincipal

    Object.assign(this, rest)
  }

  static fromFirestore(docSnap) {
    if (!docSnap.exists()) return null
    const data = docSnap.data()
    return new Actividad({
      id: docSnap.id,
      ...data
    })
  }

  toFirestore() {
    const { id, ...plain } = this
    return plain
  }
}

