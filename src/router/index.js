import { createRouter, createWebHistory } from 'vue-router'
import Landing from '@/modules/landing/views/Landing.vue'
import RegistroSocio from '@/modules/carnet/views/RegistroSocio.vue'
import IngresoSocio from '@/modules/carnet/views/IngresoSocio.vue'
import SocioDashboard from '@/modules/carnet/views/SocioDashboard.vue'

const routes = [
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
    component: SocioDashboard
  }
]

export const router = createRouter({
  history: createWebHistory(),
  routes
})

