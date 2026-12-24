import '@fontsource/geist/400.css'
import '@fontsource/geist/500.css'
import '@fontsource/geist/600.css'
import '@fontsource/geist/700.css'
import { createApp } from 'vue'
import { VueFire } from 'vuefire'
import App from './App.vue'
import './style.css'
import { router } from './router/index.js'
import { initTheme } from './composables/useTheme.js'

initTheme()

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let swRefreshing = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swRefreshing) return
    swRefreshing = true
    window.location.reload()
  })
}

const app = createApp(App)

function mountApp() {
  app.use(router)
  app.mount('#app')
}

import('./firebase.js')
  .then(({ firebaseApp }) => {
    if (firebaseApp) app.use(VueFire, { firebaseApp })
  })
  .catch((e) => {
    console.warn('Firebase no configurado:', e?.message || e)
  })
  .finally(mountApp)
