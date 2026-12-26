|<script setup>
import { computed, ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import QrcodeVue from 'qrcode.vue'
import { BookOpen, ClipboardCheck, CreditCard, Link2, LogOut, MessageCircle, Moon, QrCode, ShieldCheck, Sun, Wallet } from 'lucide-vue-next'
import { onAuthStateChanged, sendEmailVerification, signOut } from 'firebase/auth'
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage'
import { auth, storage } from '@/firebase'
import { SocioService } from '../services/SocioService'
import { CuotaService } from '@/modules/caja/services/CuotaService'
import { TarifaService } from '@/modules/caja/services/TarifaService'
import { evaluarEstadoDeudaSocio, formatARS } from '@/modules/caja/utils/cuotasCalculator'
import {
  buildDynamicCarnetQr,
  getSecondsUntilNextQrRotation
} from '../utils/carnetQr'
import {
  buildPublicPagoUrl,
  buildWhatsAppPagoLink
} from '@/modules/pagos/services/PagoOnlineService'
import { useTheme } from '@/composables/useTheme'
import { PERMISSIONS } from '@/services/auth/permissions'
import { useUserAccess } from '@/stores/user/useUserAccess'

const route = useRoute()
const router = useRouter()
const { isDark, toggleTheme } = useTheme()
const { can, loadUserAccess, clearUserAccess } = useUserAccess()
const accessDenied = computed(() => route?.query?.denied === '1')

const user = ref(null)
const socio = ref(null)
const cuotasSocio = ref([])
const tarifasMap = ref({})
const loading = ref(true)
const errorMessage = ref('')
const uploadingPhoto = ref(false)
const uploadMessage = ref('')
const resendingEmail = ref(false)
const verificationMessage = ref('')
const showPhotoActions = ref(false)
const showCamera = ref(false)
const cameraError = ref('')
const videoEl = ref(null)
const nowMs = ref(Date.now())
const isOfflineSnapshot = ref(false)
const pagoLinkCopied = ref(false)
let mediaStream = null
let qrTimer = null

const OFFLINE_CARNET_KEY_PREFIX = 'clp_carnet_offline_'

function saveOfflineCarnetSnapshot(uid, socioDoc, cuotas, tMap) {
  if (!uid || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(
      `${OFFLINE_CARNET_KEY_PREFIX}${uid}`,
      JSON.stringify({
        socio: socioDoc,
        cuotas: cuotas || [],
        tarifasMap: tMap || {},
        cachedAt: Date.now()
      })
    )
  } catch {
    // Ignorar errores de cuota de almacenamiento local
  }
}

function loadOfflineCarnetSnapshot(uid) {
  if (!uid || typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(`${OFFLINE_CARNET_KEY_PREFIX}${uid}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed?.socio ? parsed : null
  } catch {
    return null
  }
}

function clearOfflineCarnetSnapshot(uid) {
  if (!uid || typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(`${OFFLINE_CARNET_KEY_PREFIX}${uid}`)
  } catch {
    // noop
  }
}

const dynamicQrValue = computed(() =>
  user.value?.uid ? buildDynamicCarnetQr(user.value.uid, nowMs.value) : ''
)
const qrSecondsLeft = computed(() => getSecondsUntilNextQrRotation(nowMs.value))

const isEmailVerified = computed(() =>
  Boolean(user.value?.emailVerified || socio.value?.mailVerificado)
)
const hasApprovedPhoto = computed(() => Boolean(socio.value?.fotoAprobada))
const hasPendingPhoto = computed(() =>
  Boolean(socio.value?.foto && socio.value.foto !== socio.value.fotoAprobada)
)
const deudaSummary = computed(() =>
  evaluarEstadoDeudaSocio(socio.value, cuotasSocio.value, tarifasMap.value)
)
const publicPagoPath = computed(() =>
  socio.value?.dni ? `/pagar/${encodeURIComponent(String(socio.value.dni).replace(/\D+/g, ''))}` : '/pagar'
)
const whatsAppPagoUrl = computed(() =>
  socio.value?.dni ? buildWhatsAppPagoLink(socio.value, deudaSummary.value.totalAdeudado) : ''
)

async function onCopiarLinkPago() {
  if (!socio.value?.dni) return
  const url = buildPublicPagoUrl(socio.value.dni)
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
    }
    pagoLinkCopied.value = true
    setTimeout(() => {
      pagoLinkCopied.value = false
    }, 2500)
  } catch {
    // noop
  }
}

function buildPhotoPath(uid) {
  return `socios/${uid}/foto-${Date.now()}.jpg`
}

async function onResendVerification() {
  if (!user.value) return
  verificationMessage.value = ''
  resendingEmail.value = true
  try {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://carnet-club-los-pinos.web.app'
    await sendEmailVerification(user.value, {
      url: `${origin}/dashboard`,
      handleCodeInApp: true
    })
    verificationMessage.value = 'Te reenviamos el correo de verificación. Revisá tu casilla y spam.'
  } catch (err) {
    console.error(err)
    verificationMessage.value = 'No se pudo reenviar el correo. Esperá unos minutos e intentá de nuevo.'
  } finally {
    resendingEmail.value = false
  }
}

async function onLogout() {
  try {
    await signOut(auth)
  } finally {
    if (typeof document !== 'undefined' && document.cookie) {
      for (const part of document.cookie.split(';')) {
        const name = part.split('=')[0]?.trim()
        if (name) {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
        }
      }
    }
    clearOfflineCarnetSnapshot(user.value?.uid)
    clearUserAccess()
    user.value = null
    socio.value = null
    isOfflineSnapshot.value = false
    await router.replace({ name: 'ingreso-socio' })
  }
}

onMounted(() => {
  qrTimer = setInterval(() => {
    nowMs.value = Date.now()
  }, 1000)

  onAuthStateChanged(auth, async (currentUser) => {
    loading.value = true
    try {
      if (!currentUser) {
        user.value = null
        socio.value = null
        isOfflineSnapshot.value = false
        errorMessage.value = 'Debes iniciar sesión para ver tu carnet.'
        await router.replace({ name: 'ingreso-socio', query: { redirect: '/dashboard' } })
        return
      }

      if (typeof currentUser.reload === 'function') {
        try {
          await currentUser.reload()
        } catch (reloadErr) {
          console.warn('No se pudo refrescar el estado de Auth', reloadErr)
        }
      }

      user.value = currentUser
      await loadUserAccess(currentUser)
      let socioDoc = await SocioService.findByUid(currentUser.uid)
      if (!socioDoc) {
        errorMessage.value = 'No se encontró un registro de socio asociado a este usuario.'
      } else {
        if (currentUser.emailVerified && !socioDoc.mailVerificado && socioDoc.id) {
          try {
            socioDoc = await SocioService.update(socioDoc.id, { mailVerificado: true })
          } catch (syncErr) {
            console.warn('No se pudo sincronizar mailVerificado en Firestore', syncErr)
          }
        }
        socio.value = socioDoc
        errorMessage.value = ''
        isOfflineSnapshot.value = false
        try {
          const [cuotas, tMap] = await Promise.all([
            CuotaService.listByUid(currentUser.uid),
            TarifaService.getTarifasMap()
          ])
          cuotasSocio.value = cuotas
          tarifasMap.value = tMap
        } catch (cuotaErr) {
          console.warn('No se pudo consultar el estado de cuotas del socio', cuotaErr)
        }
        saveOfflineCarnetSnapshot(currentUser.uid, socio.value, cuotasSocio.value, tarifasMap.value)
      }
    } catch (err) {
      console.error(err)
      const cached = loadOfflineCarnetSnapshot(currentUser?.uid)
      if (cached?.socio) {
        socio.value = cached.socio
        cuotasSocio.value = cached.cuotas || []
        tarifasMap.value = cached.tarifasMap || {}
        isOfflineSnapshot.value = true
        errorMessage.value = ''
      } else {
        errorMessage.value = 'Ocurrió un error al cargar tu carnet.'
      }
    } finally {
      loading.value = false
    }
  })
})

async function onPhotoChange(event) {
  uploadMessage.value = ''
  const file = event.target.files?.[0]
  if (!file || !user.value || !socio.value?.id) return

  try {
    uploadingPhoto.value = true
    const path = buildPhotoPath(user.value.uid)
    const fileRef = storageRef(storage, path)
    await uploadBytes(fileRef, file)
    const url = await getDownloadURL(fileRef)
    const updated = await SocioService.update(socio.value.id, { foto: url })
    socio.value = updated
    showPhotoActions.value = false
    uploadMessage.value = 'Foto cargada correctamente. Quedará pendiente de aprobación.'
  } catch (err) {
    console.error(err)
    uploadMessage.value = 'No se pudo cargar la foto. Intentá nuevamente.'
  } finally {
    uploadingPhoto.value = false
    // limpiar input para permitir volver a elegir la misma imagen si hace falta
    if (event.target) event.target.value = ''
  }
}

async function openCamera() {
  cameraError.value = ''
  uploadMessage.value = ''
  try {
    // Si ya había una cámara abierta, la cerramos primero
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop())
      mediaStream = null
    }

    mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } })
    showCamera.value = true
    await nextTick()
    const video = videoEl.value
    if (video) {
      video.srcObject = mediaStream
      await video.play()
    }
  } catch (err) {
    console.error(err)
    cameraError.value =
      'No se pudo acceder a la cámara. Revisá los permisos del navegador o usá la opción de subir foto.'
  }
}

function closeCamera() {
  showCamera.value = false
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop())
    mediaStream = null
  }
}

async function takePhoto() {
  if (!videoEl.value || !user.value || !socio.value?.id) return
  try {
    const video = videoEl.value
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    uploadingPhoto.value = true

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    if (!blob) {
      throw new Error('No se pudo capturar la imagen.')
    }

    const path = buildPhotoPath(user.value.uid)
    const fileRef = storageRef(storage, path)
    await uploadBytes(fileRef, blob)
    const url = await getDownloadURL(fileRef)
    const updated = await SocioService.update(socio.value.id, { foto: url })
    socio.value = updated
    showPhotoActions.value = false
    uploadMessage.value = 'Foto tomada correctamente. Quedará pendiente de aprobación.'
    closeCamera()
  } catch (err) {
    console.error(err)
    uploadMessage.value = 'No se pudo tomar la foto. Intentá nuevamente.'
  } finally {
    uploadingPhoto.value = false
  }
}

onBeforeUnmount(() => {
  if (qrTimer) {
    clearInterval(qrTimer)
    qrTimer = null
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop())
  }
})
</script>

<template>
  <section class="dashboard-section">
    <div class="dashboard-container">
      <div class="dashboard-topbar">
        <RouterLink
          v-if="user"
          to="/book"
          data-testid="dashboard-book-link"
          class="dashboard-nav-btn"
          style="text-decoration: none;"
        >
          <BookOpen :size="16" />
          <span>Book</span>
        </RouterLink>
        <RouterLink
          v-if="user && can(PERMISSIONS.CARNET_VALIDATE)"
          to="/porteria"
          class="dashboard-theme-btn"
          style="text-decoration: none;"
        >
          <QrCode :size="16" />
          <span>Portería</span>
        </RouterLink>
        <RouterLink
          v-if="user && can(PERMISSIONS.CUOTAS_MANAGE)"
          to="/caja"
          class="dashboard-theme-btn"
          style="text-decoration: none;"
        >
          <Wallet :size="16" />
          <span>Caja</span>
        </RouterLink>
        <RouterLink
          v-if="user && can(PERMISSIONS.ASISTENCIA_MANAGE)"
          to="/manager"
          class="dashboard-theme-btn"
          style="text-decoration: none;"
        >
          <ClipboardCheck :size="16" />
          <span>Managers</span>
        </RouterLink>
        <RouterLink
          v-if="user && can(PERMISSIONS.SOCIOS_CREATE)"
          to="/admin/socios"
          class="dashboard-theme-btn"
          style="text-decoration: none;"
        >
          <ShieldCheck :size="16" />
          <span>{{ can(PERMISSIONS.SOCIOS_MANAGE) ? 'Administración' : 'Gestión Socios' }}</span>
        </RouterLink>
        <button
          type="button"
          class="dashboard-theme-btn"
          :aria-label="isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
          :title="isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
          @click="toggleTheme"
        >
          <Sun v-if="isDark" :size="16" />
          <Moon v-else :size="16" />
          <span>{{ isDark ? 'Tema claro' : 'Tema oscuro' }}</span>
        </button>
        <button
          v-if="user"
          type="button"
          class="dashboard-logout-btn"
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          @click="onLogout"
        >
          <LogOut :size="16" />
          <span>Salir</span>
        </button>
      </div>
      <div class="dashboard-header">
        <p v-if="accessDenied" class="dashboard-denied">
          No tenés permisos para acceder a esa sección administrativa.
        </p>
        <div v-if="user && !isEmailVerified" class="dashboard-verify-banner">
          <p class="dashboard-verify-text">
            Tu correo electrónico aún no está verificado.
          </p>
          <button
            type="button"
            class="dashboard-verify-btn"
            :disabled="resendingEmail"
            @click="onResendVerification"
          >
            {{ resendingEmail ? 'Enviando...' : 'Reenviar verificación' }}
          </button>
          <p v-if="verificationMessage" class="dashboard-verify-msg">
            {{ verificationMessage }}
          </p>
        </div>
        <div v-if="socio?.estado === 'rechazado'" class="dashboard-rejected-banner">
          <strong>Solicitud rechazada:</strong>
          {{ socio.motivoRechazo || 'Comunicate con la administración del club para regularizar tus datos.' }}
        </div>
        <p class="dashboard-label">Mi Carnet Digital</p>
        <h2 class="dashboard-title">Socio Club Los Pinos</h2>
        <p class="dashboard-desc">
          Presentá este carnet en la entrada del club y en las actividades. El código QR se usa para validar tu identidad y estado de socio.
        </p>
      </div>

      <div class="dashboard-content">
        <div
          v-if="user"
          class="carnet-card"
          :class="{
            'carnet-card-mora': deudaSummary.estadoCuenta === 'en_mora',
            'carnet-card-vencida': deudaSummary.estadoCuenta === 'vencida'
          }"
        >
          <div class="carnet-header">
            <div class="carnet-logo">
              <img src="/images/logo-los-pinos.png" alt="Club Los Pinos" />
            </div>
            <div class="carnet-club">
              <p class="carnet-club-name">Club Los Pinos</p>
              <p class="carnet-club-subtitle">Rugby &amp; Hockey</p>
            </div>
          </div>

          <div class="carnet-body">
            <div class="carnet-left">
              <div class="carnet-info">
                <p class="carnet-label">Nombre</p>
                <p class="carnet-value">
                  {{ socio?.nombre || 'Pendiente de registro' }}
                </p>

                <p class="carnet-label">Apellido</p>
                <p class="carnet-value">
                  {{ socio?.apellido || '—' }}
                </p>

                <p class="carnet-label">Documento (DNI)</p>
                <p class="carnet-value">
                  {{ socio?.dni || '—' }}
                </p>

                <p class="carnet-label">Código de socio</p>
                <p class="carnet-value" :class="{ 'carnet-pendiente': !socio?.codigo }">
                  {{ socio?.codigo || 'Pendiente de aprobación administrativa' }}
                </p>
              </div>

              <div class="carnet-photo">
                <div
                  class="carnet-photo-frame"
                  :class="{ 'carnet-photo-frame-clickable': hasApprovedPhoto }"
                  :role="hasApprovedPhoto ? 'button' : undefined"
                  :tabindex="hasApprovedPhoto ? 0 : undefined"
                  :title="hasApprovedPhoto ? 'Hacé clic para cambiar la foto' : undefined"
                  @click="hasApprovedPhoto && (showPhotoActions = !showPhotoActions)"
                  @keydown.enter.prevent="hasApprovedPhoto && (showPhotoActions = !showPhotoActions)"
                  @keydown.space.prevent="hasApprovedPhoto && (showPhotoActions = !showPhotoActions)"
                >
                  <img
                    v-if="hasApprovedPhoto"
                    :src="socio.fotoAprobada"
                    alt="Foto de socio"
                  />
                  <div v-else class="carnet-photo-placeholder">
                    <span>{{ hasPendingPhoto ? 'Foto pendiente de aprobación' : 'Foto pendiente' }}</span>
                  </div>
                </div>
                <p v-if="hasPendingPhoto && hasApprovedPhoto" class="carnet-photo-pending">
                  Nueva foto pendiente de aprobación
                </p>
                <p v-if="socio?.motivoRechazoFoto && !hasPendingPhoto" class="carnet-photo-rejected">
                  Foto rechazada: {{ socio.motivoRechazoFoto }}
                </p>
                <template v-if="!hasApprovedPhoto || showPhotoActions">
                  <label class="carnet-photo-button">
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      @change="onPhotoChange"
                      :disabled="uploadingPhoto || !user"
                    />
                    <span>{{ uploadingPhoto ? 'Subiendo foto...' : 'Cargar / Tomar foto' }}</span>
                  </label>
                  <button
                    type="button"
                    class="carnet-photo-button secondary"
                    :disabled="uploadingPhoto || !user"
                    @click="openCamera"
                  >
                    <span>Usar cámara del dispositivo</span>
                  </button>
                </template>
                <p v-if="uploadMessage" class="carnet-photo-message">
                  {{ uploadMessage }}
                </p>
              </div>
            </div>

            <div class="carnet-qr">
              <QrcodeVue :value="dynamicQrValue" :size="132" level="M" />
              <p class="carnet-qr-timer" data-testid="qr-timer">
                QR dinámico • {{ qrSecondsLeft }}s
              </p>
              <p v-if="isOfflineSnapshot" class="carnet-qr-offline" data-testid="offline-badge">
                Modo offline
              </p>
              <p class="carnet-qr-caption">
                N° {{ socio?.codigo || '—' }}
              </p>
            </div>
          </div>

          <div class="carnet-footer">
            <span
              class="carnet-status"
              :class="{
                'carnet-status-deuda': socio?.estado === 'activo' && socio?.codigo && deudaSummary.estadoCuenta === 'en_mora',
                'carnet-status-vencida': socio?.estado === 'activo' && socio?.codigo && deudaSummary.estadoCuenta === 'vencida',
                'carnet-status-ok': socio?.estado === 'activo' && socio?.codigo && !deudaSummary.tieneDeudaExigible,
                'carnet-status-pendiente': socio?.estado !== 'activo' || !socio?.codigo
              }"
            >
              {{
                socio?.estado === 'activo' && socio?.codigo
                  ? deudaSummary.estadoCuenta === 'en_mora'
                    ? `En mora (${formatARS(deudaSummary.deudaEnMora + deudaSummary.deudaVencida)})`
                    : deudaSummary.estadoCuenta === 'vencida'
                      ? `Deuda vencida (${formatARS(deudaSummary.deudaVencida)})`
                      : deudaSummary.estadoCuenta === 'exento'
                        ? 'Carnet habilitado • Colaborador'
                        : 'Carnet habilitado'
                  : 'Carnet pendiente de aprobación'
              }}
            </span>
          </div>
        </div>

        <div
          v-if="deudaSummary.totalAdeudado > 0"
          class="dashboard-deuda-box"
          :class="{
            'dashboard-deuda-mora': deudaSummary.estadoCuenta === 'en_mora',
            'dashboard-deuda-vencida': deudaSummary.estadoCuenta === 'vencida'
          }"
        >
          <p class="dashboard-deuda-title">
            Estado de Cuenta Corriente
          </p>
          <div class="dashboard-deuda-grid">
            <span v-if="deudaSummary.deudaEnMora > 0" class="deuda-pill-mora">
              En mora: {{ formatARS(deudaSummary.deudaEnMora) }}
            </span>
            <span v-if="deudaSummary.deudaVencida > 0" class="deuda-pill-vencida">
              Vencida: {{ formatARS(deudaSummary.deudaVencida) }}
            </span>
            <span v-if="deudaSummary.deudaAVencer > 0" class="deuda-pill-avencer">
              A vencer: {{ formatARS(deudaSummary.deudaAVencer) }}
            </span>
          </div>
          <p v-if="deudaSummary.tieneDeudaExigible" class="dashboard-deuda-sub">
            Acercate a Tesorería / Caja o aboná tus cuotas online con Mercado Pago.
          </p>
          <div v-if="socio?.dni" class="dashboard-deuda-actions">
            <RouterLink
              :to="publicPagoPath"
              data-testid="btn-ir-pagar-mp"
              class="dashboard-mp-btn"
              style="text-decoration: none;"
            >
              <CreditCard :size="15" />
              <span>Pagar con Mercado Pago</span>
            </RouterLink>
            <a
              :href="whatsAppPagoUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="dashboard-share-btn"
              style="text-decoration: none;"
            >
              <MessageCircle :size="15" />
              <span>Enviar link por WhatsApp</span>
            </a>
            <button
              type="button"
              class="dashboard-share-btn"
              @click="onCopiarLinkPago"
            >
              <Link2 :size="15" />
              <span>{{ pagoLinkCopied ? 'Link copiado' : 'Copiar link' }}</span>
            </button>
          </div>
        </div>

        <div class="dashboard-side">
          <p v-if="loading" class="dashboard-message">Cargando datos de socio...</p>
          <p v-else-if="errorMessage" class="dashboard-message dashboard-error">
            {{ errorMessage }}
          </p>
          <p v-else class="dashboard-message">
            Si tus datos no son correctos o todavía no ves tu código de socio,
            acercate a la administración del club para completar la validación.
          </p>
        </div>
      </div>
      <div v-if="showCamera" class="camera-overlay">
        <div class="camera-modal">
          <video ref="videoEl" autoplay playsinline class="camera-video" />
          <p v-if="cameraError" class="camera-error">
            {{ cameraError }}
          </p>
          <div class="camera-actions">
            <button type="button" class="camera-btn" @click="takePhoto">
              Tomar foto
            </button>
            <button type="button" class="camera-btn secondary" @click="closeCamera">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.dashboard-section {
  font-family: 'Geist', system-ui, sans-serif;
  background-color: var(--secondary);
  padding-top: 5rem;
  padding-bottom: 5rem;
}

.dashboard-container {
  max-width: 80rem;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
}

.dashboard-topbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.dashboard-nav-btn,
.dashboard-theme-btn,
.dashboard-logout-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--border);
  background-color: var(--card);
  color: var(--foreground);
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s, border-color 0.2s, color 0.2s;
}

.dashboard-nav-btn:hover,
.dashboard-theme-btn:hover {
  background-color: var(--background);
}

.dashboard-logout-btn:hover {
  border-color: var(--destructive);
  color: var(--destructive);
}

.dashboard-header {
  max-width: 40rem;
  margin-left: auto;
  margin-right: auto;
  text-align: center;
}

.dashboard-label {
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--primary);
}

.dashboard-title {
  margin: 0.75rem 0 0;
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 2rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  text-transform: uppercase;
  color: var(--foreground);
}

@media (min-width: 768px) {
  .dashboard-title {
    font-size: 2.5rem;
  }
}

.dashboard-desc {
  margin: 1rem auto 0;
  max-width: 36rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.95rem;
  line-height: 1.7;
  color: var(--muted-foreground);
}

.dashboard-content {
  margin-top: 3rem;
  display: flex;
  flex-direction: column;
  gap: 2rem;
}

.carnet-card {
  max-width: 26rem;
  margin-left: auto;
  margin-right: auto;
  border-radius: 1rem;
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--card-foreground);
  padding: 1.75rem;
  box-shadow: 0 18px 40px oklch(0 0 0 / 0.16);
}

.carnet-card-mora {
  border: 2px solid var(--destructive);
}

.carnet-card-vencida {
  border: 2px solid oklch(0.62 0.16 65);
}

@media (min-width: 768px) {
  .carnet-card {
    padding: 2rem;
  }
}

.carnet-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.carnet-logo img {
  width: 2.75rem;
  height: 2.75rem;
  object-fit: contain;
}

.carnet-club-name {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--foreground);
}

.carnet-club-subtitle {
  margin: 0.15rem 0 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.75rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted-foreground);
}

.carnet-body {
  margin-top: 1.5rem;
  display: flex;
  gap: 1.5rem;
  align-items: flex-start;
  justify-content: space-between;
}

@media (max-width: 640px) {
  .carnet-body {
    flex-direction: column;
  }
}

.carnet-info {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.carnet-left {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.carnet-label {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--muted-foreground);
}

.carnet-value {
  margin: 0.1rem 0 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--card-foreground);
}

.carnet-pendiente {
  color: oklch(0.58 0.18 60);
}

.carnet-qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  width: 9.75rem;
  box-sizing: border-box;
  padding: 0.75rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
  background-color: var(--secondary);
}

.carnet-qr-timer {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--primary);
  text-align: center;
}

.carnet-qr-offline {
  margin: 0;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.65rem;
  font-weight: 600;
  background-color: oklch(0.62 0.16 65 / 0.18);
  color: oklch(0.55 0.16 65);
  text-align: center;
}

.carnet-qr-caption {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.7rem;
  color: var(--muted-foreground);
  word-break: break-all;
  text-align: center;
}

.carnet-photo {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.carnet-photo-frame {
  width: 9.75rem;
  height: 9.75rem;
  box-sizing: border-box;
  border-radius: 0.75rem;
  overflow: hidden;
  border: 1px solid var(--border);
  background-color: var(--secondary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.carnet-photo-frame-clickable {
  cursor: pointer;
  transition: transform 0.15s ease, border-color 0.15s ease;
}

.carnet-photo-frame-clickable:hover {
  border-color: var(--primary);
  transform: scale(1.03);
}

.carnet-photo-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.carnet-photo-placeholder {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.7rem;
  color: var(--muted-foreground);
  text-align: center;
  padding: 0.5rem;
}

.carnet-photo-button {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.375rem 0.75rem;
  border-radius: 999px;
  background-color: var(--primary);
  cursor: pointer;
}

.carnet-photo-button.secondary {
  margin-left: 0.25rem;
  background-color: transparent;
  border: 1px solid var(--border);
}

.carnet-photo-button.secondary span {
  color: var(--foreground);
}

.carnet-photo-button span {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.7rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--primary-foreground);
}

.carnet-photo-button input[type='file'] {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.carnet-photo-message {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.7rem;
  color: var(--muted-foreground);
}

.carnet-photo-pending {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.68rem;
  font-weight: 600;
  color: oklch(0.58 0.18 60);
}

.carnet-photo-rejected {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--destructive);
}

.carnet-photo-hint {
  margin: 0;
  margin-top: 0.2rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.65rem;
  color: oklch(0.75 0 0);
}

.camera-overlay {
  position: fixed;
  inset: 0;
  background-color: oklch(0 0 0 / 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.camera-modal {
  max-width: 22rem;
  width: 100%;
  background-color: var(--background);
  border-radius: 0.75rem;
  padding: 1rem;
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.camera-video {
  width: 100%;
  border-radius: 0.5rem;
  background-color: black;
}

.camera-error {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8rem;
  color: var(--destructive);
}

.camera-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

.camera-btn {
  padding: 0.4rem 0.9rem;
  border-radius: 999px;
  border: none;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  cursor: pointer;
  background-color: var(--primary);
  color: var(--primary-foreground);
}

.camera-btn.secondary {
  background-color: transparent;
  border: 1px solid var(--border);
  color: var(--foreground);
}

.carnet-footer {
  margin-top: 1.25rem;
  display: flex;
  justify-content: flex-end;
}

.carnet-status {
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.09em;
  text-transform: uppercase;
}

.carnet-status-ok {
  background-color: oklch(0.45 0.12 150);
  color: oklch(0.98 0 0);
}

.carnet-status-deuda {
  background-color: var(--destructive);
  color: oklch(0.99 0 0);
}

.carnet-status-vencida {
  background-color: oklch(0.55 0.16 65);
  color: oklch(0.99 0 0);
}

.carnet-status-pendiente {
  background-color: oklch(0.4 0.12 60);
  color: oklch(0.98 0 0);
}

.dashboard-deuda-box {
  max-width: 26rem;
  margin: 0 auto;
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
  background-color: var(--card);
  text-align: center;
}

.dashboard-deuda-mora {
  border-color: var(--destructive);
}

.dashboard-deuda-vencida {
  border-color: oklch(0.62 0.16 65);
}

.dashboard-deuda-title {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--foreground);
}

.dashboard-deuda-grid {
  margin-top: 0.45rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.4rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.75rem;
  font-weight: 600;
}

.deuda-pill-mora {
  color: var(--destructive);
}

.deuda-pill-vencida {
  color: oklch(0.58 0.18 60);
}

.deuda-pill-avencer {
  color: var(--muted-foreground);
}

.dashboard-deuda-sub {
  margin: 0.25rem 0 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.78rem;
  color: var(--muted-foreground);
}

.dashboard-side {
  font-family: 'Inter', system-ui, sans-serif;
}

.dashboard-message {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.7;
  color: var(--muted-foreground);
}

.dashboard-error {
  color: var(--destructive);
}

.dashboard-denied {
  margin: 0 auto 0.75rem;
  max-width: 28rem;
  padding: 0.5rem 0.85rem;
  border-radius: 0.5rem;
  border: 1px solid var(--destructive);
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8rem;
  color: var(--destructive);
}

.dashboard-verify-banner {
  margin: 0 auto 0.75rem;
  max-width: 30rem;
  padding: 0.65rem 0.9rem;
  border-radius: 0.6rem;
  border: 1px solid oklch(0.68 0.16 65);
  background-color: var(--card);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
}

.dashboard-verify-text {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8rem;
  font-weight: 600;
  color: oklch(0.58 0.18 60);
}

.dashboard-verify-btn {
  padding: 0.35rem 0.85rem;
  border-radius: 999px;
  border: 1px solid var(--primary);
  background-color: var(--primary);
  color: var(--primary-foreground);
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.dashboard-verify-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.dashboard-verify-msg {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.75rem;
  color: var(--muted-foreground);
}

.dashboard-rejected-banner {
  margin: 0 auto 0.75rem;
  max-width: 30rem;
  padding: 0.65rem 0.9rem;
  border-radius: 0.6rem;
  border: 1px solid var(--destructive);
  background-color: var(--card);
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8rem;
  color: var(--destructive);
}
.dashboard-deuda-actions {
  margin-top: 0.85rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
}

.dashboard-mp-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.9rem;
  border-radius: 0.6rem;
  background-color: #0284c7;
  color: #ffffff;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.dashboard-mp-btn:hover {
  background-color: #0369a1;
}

.dashboard-share-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.48rem 0.8rem;
  border-radius: 0.6rem;
  border: 1px solid var(--border);
  background-color: var(--card);
  color: var(--foreground);
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.dashboard-share-btn:hover {
  background-color: var(--background);
}
</style>

