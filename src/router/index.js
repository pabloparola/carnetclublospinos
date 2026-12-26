import { createRouter, createWebHistory } from 'vue-router'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '@/firebase'
import { PERMISSIONS, hasPermission } from '@/services/auth/permissions'
import { loadUserAccess } from '@/stores/user/useUserAccess'
import Landing from '@/modules/landing/views/Landing.vue'
import RegistroSocio from '@/modules/carnet/views/RegistroSocio.vue'
import IngresoSocio from '@/modules/carnet/views/IngresoSocio.vue'
import SocioDashboard from '@/modules/carnet/views/SocioDashboard.vue'
import AdminMailTemplates from '@/modules/admin/views/AdminMailTemplates.vue'
import AdminSocios from '@/modules/admin/views/AdminSocios.vue'
import AdminUsuarios from '@/modules/admin/views/AdminUsuarios.vue'
import AdminBackup from '@/modules/admin/views/AdminBackup.vue'
import AdminIntegraciones from '@/modules/admin/views/AdminIntegraciones.vue'
import AdminLandingMedia from '@/modules/admin/views/AdminLandingMedia.vue'
import AdminGruposFamiliares from '@/modules/admin/views/AdminGruposFamiliares.vue'
import ManagerDashboard from '@/modules/manager/views/ManagerDashboard.vue'
import CajaDashboard from '@/modules/caja/views/CajaDashboard.vue'
import VerificarComprobante from '@/modules/caja/views/VerificarComprobante.vue'
import PorteriaDashboard from '@/modules/porteria/views/PorteriaDashboard.vue'
import PagoPublico from '@/modules/pagos/views/PagoPublico.vue'
import BookDashboard from '@/modules/book/views/BookDashboard.vue'

export async function getAuthenticatedUser() {
  if (typeof auth?.authStateReady === 'function') {
    await auth.authStateReady()
    return auth.currentUser
  }
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        unsubscribe()
        resolve(user)
      },
      () => {
        unsubscribe()
        resolve(null)
      }
    )
  })
}

export const routes = [
  {
    path: '/',
    name: 'landing',
    component: Landing
  },
  {
    path: '/registro',
    name: 'registro-socio',
    component: RegistroSocio
  },
  {
    path: '/ingreso',
    name: 'ingreso-socio',
    component: IngresoSocio
  },
  {
    path: '/pagar',
    name: 'pago-publico',
    component: PagoPublico
  },
  {
    path: '/pagar/:dni',
    name: 'pago-publico-dni',
    component: PagoPublico
  },
  {
    path: '/dashboard',
    name: 'socio-dashboard',
    component: SocioDashboard,
    meta: { requiresAuth: true }
  },
  {
    path: '/book',
    name: 'book-encuentros',
    component: BookDashboard,
    meta: { requiresAuth: true }
  },
  {
    path: '/admin/templates-mail',
    name: 'admin-mail-templates',
    component: AdminMailTemplates,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.MAIL_TEMPLATES_MANAGE }
  },
  {
    path: '/admin/socios',
    name: 'admin-socios',
    component: AdminSocios,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.SOCIOS_CREATE }
  },
  {
    path: '/admin/usuarios',
    name: 'admin-usuarios',
    component: AdminUsuarios,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.ROLES_MANAGE }
  },
  {
    path: '/admin/backup',
    name: 'admin-backup',
    component: AdminBackup,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.BACKUP_MANAGE }
  },
  {
    path: '/admin/integraciones',
    name: 'admin-integraciones',
    component: AdminIntegraciones,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.INTEGRACIONES_MANAGE }
  },
  {
    path: '/admin/landing',
    name: 'admin-landing-media',
    component: AdminLandingMedia,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.LANDING_MEDIA_MANAGE }
  },
  {
    path: '/admin/grupos-familiares',
    name: 'admin-grupos-familiares',
    component: AdminGruposFamiliares,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.GRUPOS_FAMILIARES_MANAGE }
  },
  {
    path: '/manager',
    name: 'manager-dashboard',
    component: ManagerDashboard,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.ASISTENCIA_MANAGE }
  },
  {
    path: '/caja',
    name: 'caja-dashboard',
    component: CajaDashboard,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.CUOTAS_MANAGE }
  },
  {
    path: '/verificar',
    name: 'verificar-comprobante',
    component: VerificarComprobante,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.CUOTAS_MANAGE }
  },
  {
    path: '/verificar/:codigo',
    name: 'verificar-comprobante-codigo',
    component: VerificarComprobante,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.CUOTAS_MANAGE }
  },
  {
    path: '/porteria',
    name: 'porteria-dashboard',
    component: PorteriaDashboard,
    meta: { requiresAuth: true, requiredPermission: PERMISSIONS.CARNET_VALIDATE }
  }
]

export const router = createRouter({
  history: createWebHistory(),
  routes
})

export async function authGuard(to) {
  if (!to.meta?.requiresAuth) return true
  const user = await getAuthenticatedUser()
  if (!user) {
    return {
      name: 'ingreso-socio',
      query: { redirect: to.fullPath }
    }
  }
  if (to.meta?.requiredPermission) {
    const profile = await loadUserAccess(user)
    if (!profile?.activo || !hasPermission(profile.roles, to.meta.requiredPermission)) {
      return {
        name: 'socio-dashboard',
        query: { denied: '1' }
      }
    }
  }
  return true
}

router.beforeEach(authGuard)

