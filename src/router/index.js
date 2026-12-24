import { createRouter, createWebHistory } from 'vue-router'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '@/firebase'
import Landing from '@/modules/landing/views/Landing.vue'
import RegistroSocio from '@/modules/carnet/views/RegistroSocio.vue'
import IngresoSocio from '@/modules/carnet/views/IngresoSocio.vue'
import SocioDashboard from '@/modules/carnet/views/SocioDashboard.vue'
import AdminMailTemplates from '@/modules/admin/views/AdminMailTemplates.vue'
import AdminSocios from '@/modules/admin/views/AdminSocios.vue'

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
    path: '/dashboard',
    name: 'socio-dashboard',
    component: SocioDashboard,
    meta: { requiresAuth: true }
  },
  {
    path: '/admin/templates-mail',
    name: 'admin-mail-templates',
    component: AdminMailTemplates,
    meta: { requiresAuth: true }
  },
  {
    path: '/admin/socios',
    name: 'admin-socios',
    component: AdminSocios,
    meta: { requiresAuth: true }
  }
]

export const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach(async (to) => {
  if (!to.meta?.requiresAuth) return true
  const user = await getAuthenticatedUser()
  if (!user) {
    return {
      name: 'ingreso-socio',
      query: { redirect: to.fullPath }
    }
  }
  return true
})

