import { describe, it, expect } from 'vitest'
import {
  ROLES,
  PERMISSIONS,
  hasPermission,
  hasAnyRole,
  canManageSport,
  normalizeRoles
} from '@/services/auth/permissions'

describe('RBAC permissions matrix', () => {
  it('normaliza y deduplica roles válidos ignorando desconocidos', () => {
    expect(normalizeRoles(['Socio', 'MANAGER', 'invalido', 'socio'])).toEqual(['socio', 'manager'])
  })

  it('otorga a admin todos los permisos y todos los deportes', () => {
    for (const perm of Object.values(PERMISSIONS)) {
      expect(hasPermission([ROLES.ADMIN], perm)).toBe(true)
    }
    expect(canManageSport({ roles: [ROLES.ADMIN], deportesAsignados: [] }, 'RUGBY')).toBe(true)
    expect(canManageSport({ roles: [ROLES.ADMIN], deportesAsignados: [] }, 'HOCKEY')).toBe(true)
  })

  it('permite baja lógica a administrativo pero reserva eliminación definitiva y gestión de roles a admin', () => {
    expect(hasPermission([ROLES.ADMINISTRATIVO], PERMISSIONS.SOCIOS_MANAGE)).toBe(true)
    expect(hasPermission([ROLES.ADMINISTRATIVO], PERMISSIONS.GRUPOS_FAMILIARES_MANAGE)).toBe(true)
    expect(hasPermission([ROLES.ADMINISTRATIVO], PERMISSIONS.SOCIOS_BAJA)).toBe(true)
    expect(hasPermission([ROLES.ADMINISTRATIVO], PERMISSIONS.MAIL_TEMPLATES_MANAGE)).toBe(true)
    expect(hasPermission([ROLES.ADMINISTRATIVO], PERMISSIONS.SOCIOS_DELETE)).toBe(false)
    expect(hasPermission([ROLES.ADMINISTRATIVO], PERMISSIONS.ROLES_MANAGE)).toBe(false)
    expect(hasPermission([ROLES.ADMINISTRATIVO], PERMISSIONS.BACKUP_MANAGE)).toBe(false)
    expect(hasPermission([ROLES.CAJERO], PERMISSIONS.BACKUP_MANAGE)).toBe(false)
    expect(hasPermission([ROLES.ADMIN], PERMISSIONS.BACKUP_MANAGE)).toBe(true)
    expect(hasPermission([ROLES.ADMINISTRATIVO], PERMISSIONS.INTEGRACIONES_MANAGE)).toBe(false)
    expect(hasPermission([ROLES.CAJERO], PERMISSIONS.INTEGRACIONES_MANAGE)).toBe(false)
    expect(hasPermission([ROLES.ADMIN], PERMISSIONS.INTEGRACIONES_MANAGE)).toBe(true)
    expect(hasPermission([ROLES.ADMINISTRATIVO], PERMISSIONS.LANDING_MEDIA_MANAGE)).toBe(false)
    expect(hasPermission([ROLES.ADMIN], PERMISSIONS.LANDING_MEDIA_MANAGE)).toBe(true)
    expect(hasPermission([ROLES.ADMINISTRATIVO], PERMISSIONS.BOOK_MANAGE)).toBe(true)
    expect(hasPermission([ROLES.MANAGER], PERMISSIONS.BOOK_MANAGE)).toBe(true)
    expect(hasPermission([ROLES.SOCIO], PERMISSIONS.BOOK_MANAGE)).toBe(false)
  })

  it('limita a portero solo a validación de carnet y a cajero a cuotas/cobranzas', () => {
    expect(hasPermission([ROLES.PORTERO], PERMISSIONS.CARNET_VALIDATE)).toBe(true)
    expect(hasPermission([ROLES.PORTERO], PERMISSIONS.SOCIOS_MANAGE)).toBe(false)
    expect(hasPermission([ROLES.PORTERO], PERMISSIONS.CUOTAS_MANAGE)).toBe(false)

    expect(hasPermission([ROLES.CAJERO], PERMISSIONS.CUOTAS_MANAGE)).toBe(true)
    expect(hasPermission([ROLES.CAJERO], PERMISSIONS.GRUPOS_FAMILIARES_MANAGE)).toBe(true)
    expect(hasPermission([ROLES.MANAGER], PERMISSIONS.GRUPOS_FAMILIARES_MANAGE)).toBe(false)
    expect(hasPermission([ROLES.CAJERO], PERMISSIONS.CUOTAS_ANULAR_HOY)).toBe(true)
    expect(hasPermission([ROLES.CAJERO], PERMISSIONS.CUOTAS_ANULAR_CUALQUIERA)).toBe(false)
    expect(hasPermission([ROLES.ADMIN], PERMISSIONS.CUOTAS_ANULAR_CUALQUIERA)).toBe(true)
    expect(hasPermission([ROLES.CAJERO], PERMISSIONS.SOCIOS_BAJA)).toBe(false)
    expect(hasPermission([ROLES.CAJERO], PERMISSIONS.ASISTENCIA_MANAGE)).toBe(false)
  })

  it('acota a manager por deporte asignado y soporta multi-rol (socio + manager)', () => {
    const profile = { roles: [ROLES.SOCIO, ROLES.MANAGER], deportesAsignados: ['RUGBY'] }
    expect(hasPermission(profile.roles, PERMISSIONS.CARNET_VIEW_OWN)).toBe(true)
    expect(hasPermission(profile.roles, PERMISSIONS.ASISTENCIA_MANAGE)).toBe(true)
    expect(hasPermission(profile.roles, PERMISSIONS.DEPORTE_CATEGORIAS_MANAGE)).toBe(true)
    expect(hasPermission(profile.roles, PERMISSIONS.SOCIOS_MANAGE)).toBe(false)

    expect(canManageSport(profile, 'RUGBY')).toBe(true)
    expect(canManageSport(profile, 'HOCKEY')).toBe(false)
    expect(hasPermission(profile.roles, PERMISSIONS.SOCIOS_CREATE)).toBe(true)
    expect(hasAnyRole(profile.roles, [ROLES.MANAGER])).toBe(true)
  })
})
