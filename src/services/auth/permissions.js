export const ROLES = Object.freeze({
  SOCIO: 'socio',
  PORTERO: 'portero',
  MANAGER: 'manager',
  CAJERO: 'cajero',
  ADMINISTRATIVO: 'administrativo',
  ADMIN: 'admin'
})

export const ALL_ROLES = Object.freeze([
  { id: ROLES.SOCIO, label: 'Socio', description: 'Carnet digital propio y carga de foto.' },
  { id: ROLES.PORTERO, label: 'Portero', description: 'Validación/escaneo de carnet QR en acceso.' },
  {
    id: ROLES.MANAGER,
    label: 'Manager / Entrenador',
    description: 'Habilitación en categorías y asistencia por deporte asignado.'
  },
  { id: ROLES.CAJERO, label: 'Cajero', description: 'Consulta de cuotas, cobranza y actualización de deuda.' },
  {
    id: ROLES.ADMINISTRATIVO,
    label: 'Administrativo',
    description: 'Aprobación de altas, N° de socio, fotos, edición, baja lógica y templates de mail.'
  },
  {
    id: ROLES.ADMIN,
    label: 'Administrador',
    description: 'Control total: roles, tarifas, borrado definitivo y configuración.'
  }
])

export const DEPORTES = Object.freeze([
  { id: 'RUGBY', label: 'Rugby' },
  { id: 'HOCKEY', label: 'Hockey' }
])

export const PERMISSIONS = Object.freeze({
  CARNET_VIEW_OWN: 'carnet:view_own',
  CARNET_VALIDATE: 'carnet:validate',
  SOCIOS_READ: 'socios:read',
  SOCIOS_CREATE: 'socios:create',
  SOCIOS_MANAGE: 'socios:manage',
  SOCIOS_APPROVE_PHOTO: 'socios:approve_photo',
  SOCIOS_BAJA: 'socios:baja',
  SOCIOS_DELETE: 'socios:delete',
  DEPORTE_CATEGORIAS_MANAGE: 'deporte:categorias_manage',
  ASISTENCIA_MANAGE: 'asistencia:manage',
  CUOTAS_READ: 'cuotas:read',
  CUOTAS_MANAGE: 'cuotas:manage',
  CUOTAS_ANULAR_HOY: 'cuotas:anular_hoy',
  CUOTAS_ANULAR_CUALQUIERA: 'cuotas:anular_cualquiera',
  GRUPOS_FAMILIARES_MANAGE: 'grupos_familiares:manage',
  TARIFAS_MANAGE: 'tarifas:manage',
  MAIL_TEMPLATES_MANAGE: 'mail_templates:manage',
  ROLES_MANAGE: 'roles:manage',
  BACKUP_MANAGE: 'backup:manage',
  INTEGRACIONES_MANAGE: 'integraciones:manage',
  LANDING_MEDIA_MANAGE: 'landing:media_manage',
  BOOK_MANAGE: 'book:manage'
})

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.SOCIO]: [PERMISSIONS.CARNET_VIEW_OWN],
  [ROLES.PORTERO]: [PERMISSIONS.CARNET_VALIDATE],
  [ROLES.MANAGER]: [
    PERMISSIONS.CARNET_VALIDATE,
    PERMISSIONS.SOCIOS_READ,
    PERMISSIONS.SOCIOS_CREATE,
    PERMISSIONS.DEPORTE_CATEGORIAS_MANAGE,
    PERMISSIONS.ASISTENCIA_MANAGE,
    PERMISSIONS.BOOK_MANAGE
  ],
  [ROLES.CAJERO]: [
    PERMISSIONS.CARNET_VALIDATE,
    PERMISSIONS.SOCIOS_READ,
    PERMISSIONS.CUOTAS_READ,
    PERMISSIONS.CUOTAS_MANAGE,
    PERMISSIONS.CUOTAS_ANULAR_HOY,
    PERMISSIONS.GRUPOS_FAMILIARES_MANAGE
  ],
  [ROLES.ADMINISTRATIVO]: [
    PERMISSIONS.CARNET_VALIDATE,
    PERMISSIONS.SOCIOS_READ,
    PERMISSIONS.SOCIOS_CREATE,
    PERMISSIONS.SOCIOS_MANAGE,
    PERMISSIONS.SOCIOS_APPROVE_PHOTO,
    PERMISSIONS.SOCIOS_BAJA,
    PERMISSIONS.DEPORTE_CATEGORIAS_MANAGE,
    PERMISSIONS.CUOTAS_READ,
    PERMISSIONS.GRUPOS_FAMILIARES_MANAGE,
    PERMISSIONS.MAIL_TEMPLATES_MANAGE,
    PERMISSIONS.BOOK_MANAGE
  ],
  [ROLES.ADMIN]: Object.values(PERMISSIONS)
})

const VALID_ROLE_SET = new Set(Object.values(ROLES))

export function normalizeRoles(roles) {
  const list = Array.isArray(roles) ? roles : roles ? [roles] : []
  const cleaned = list
    .map((r) => String(r || '').trim().toLowerCase())
    .filter((r) => VALID_ROLE_SET.has(r))
  return [...new Set(cleaned)]
}

export function hasRole(roles, role) {
  return normalizeRoles(roles).includes(role)
}

export function hasAnyRole(roles, allowedRoles = []) {
  const userRoles = normalizeRoles(roles)
  if (userRoles.includes(ROLES.ADMIN)) return true
  return allowedRoles.some((r) => userRoles.includes(r))
}

export function hasPermission(roles, permission) {
  const userRoles = normalizeRoles(roles)
  if (userRoles.includes(ROLES.ADMIN)) return true
  return userRoles.some((role) => (ROLE_PERMISSIONS[role] || []).includes(permission))
}

export function canManageSport(profile, deporte) {
  if (!profile) return false
  const roles = normalizeRoles(profile.roles)
  if (roles.includes(ROLES.ADMIN) || roles.includes(ROLES.ADMINISTRATIVO)) {
    return true
  }
  if (!roles.includes(ROLES.MANAGER)) {
    return false
  }
  const target = String(deporte || '').trim().toUpperCase()
  if (!target) return false
  const assigned = Array.isArray(profile.deportesAsignados)
    ? profile.deportesAsignados.map((d) => String(d || '').trim().toUpperCase())
    : []
  return assigned.includes(target)
}
