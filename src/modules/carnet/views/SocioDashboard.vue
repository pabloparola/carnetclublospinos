|<script setup>
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import QrcodeVue from 'qrcode.vue'
import { onAuthStateChanged } from 'firebase/auth'
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage'
import { auth, storage } from '@/firebase'
import { SocioService } from '../services/SocioService'

const user = ref(null)
const socio = ref(null)
const loading = ref(true)
const errorMessage = ref('')
const uploadingPhoto = ref(false)
const uploadMessage = ref('')
const showCamera = ref(false)
const cameraError = ref('')
const videoEl = ref(null)
let mediaStream = null

onMounted(() => {
  onAuthStateChanged(auth, async (currentUser) => {
    loading.value = true
    try {
      if (!currentUser) {
        user.value = null
        socio.value = null
        errorMessage.value = 'Debes iniciar sesión para ver tu carnet.'
        return
      }

      user.value = currentUser
      const socioDoc = await SocioService.findByUid(currentUser.uid)
      if (!socioDoc) {
        errorMessage.value = 'No se encontró un registro de socio asociado a este usuario.'
      } else {
        socio.value = socioDoc
        errorMessage.value = ''
      }
    } catch (err) {
      console.error(err)
      errorMessage.value = 'Ocurrió un error al cargar tu carnet.'
    } finally {
      loading.value = false
    }
  })
})

const qrValue = () => {
  if (!user.value) return ''
  return user.value.uid
}

async function onPhotoChange(event) {
  uploadMessage.value = ''
  const file = event.target.files?.[0]
  if (!file || !user.value || !socio.value?.id) return

  try {
    uploadingPhoto.value = true
    const path = `socios/${user.value.uid}/foto-perfil.jpg`
    const fileRef = storageRef(storage, path)
    await uploadBytes(fileRef, file)
    const url = await getDownloadURL(fileRef)
    const updated = await SocioService.update(socio.value.id, { foto: url })
    socio.value = updated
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

    const path = `socios/${user.value.uid}/foto-perfil.jpg`
    const fileRef = storageRef(storage, path)
    await uploadBytes(fileRef, blob)
    const url = await getDownloadURL(fileRef)
    const updated = await SocioService.update(socio.value.id, { foto: url })
    socio.value = updated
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
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop())
  }
})
</script>

<template>
  <section class="dashboard-section">
    <div class="dashboard-container">
      <div class="dashboard-header">
        <p class="dashboard-label">Mi Carnet Digital</p>
        <h2 class="dashboard-title">Socio Club Los Pinos</h2>
        <p class="dashboard-desc">
          Presentá este carnet en la entrada del club y en las actividades. El código QR se usa para validar tu identidad y estado de socio.
        </p>
      </div>

      <div class="dashboard-content">
        <div class="carnet-card">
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
                <div class="carnet-photo-frame">
                  <img
                    v-if="socio?.foto"
                    :src="socio.foto"
                    alt="Foto de socio"
                  />
                  <div v-else class="carnet-photo-placeholder">
                    <span>Foto pendiente</span>
                  </div>
                </div>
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
                <p v-if="uploadMessage" class="carnet-photo-message">
                  {{ uploadMessage }}
                </p>
              </div>
            </div>

            <div class="carnet-qr">
              <QrcodeVue :value="qrValue()" :size="132" level="M" />
              <p class="carnet-qr-caption">
                UID: {{ user?.uid || '—' }}
              </p>
            </div>
          </div>

          <div class="carnet-footer">
            <span
              class="carnet-status"
              :class="{
                'carnet-status-ok': socio?.estado === 'activo' && socio?.codigo,
                'carnet-status-pendiente': socio?.estado !== 'activo' || !socio?.codigo
              }"
            >
              {{
                socio?.estado === 'activo' && socio?.codigo
                  ? 'Carnet habilitado'
                  : 'Carnet pendiente de aprobación'
              }}
            </span>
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
  background: oklch(0.2 0.01 160);
  padding: 1.75rem;
  box-shadow: 0 18px 40px oklch(0 0 0 / 0.35);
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
  color: oklch(0.7 0 0);
}

.carnet-value {
  margin: 0.1rem 0 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.9rem;
  color: var(--foreground);
}

.carnet-pendiente {
  color: oklch(0.75 0.2 60);
}

.carnet-qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  border-radius: 0.75rem;
  background-color: oklch(0.15 0.005 160 / 0.9);
}

.carnet-qr-caption {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.7rem;
  color: oklch(0.8 0 0);
}

.carnet-photo {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.carnet-photo-frame {
  width: 5rem;
  height: 5rem;
  border-radius: 0.75rem;
  overflow: hidden;
  border: 1px solid oklch(0.3 0.01 160);
  background-color: oklch(0.16 0.005 160);
  display: flex;
  align-items: center;
  justify-content: center;
}

.carnet-photo-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.carnet-photo-placeholder {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.7rem;
  color: oklch(0.7 0 0);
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
  background-color: oklch(0.2 0.01 160);
  cursor: pointer;
}

.carnet-photo-button.secondary {
  margin-left: 0.25rem;
  background-color: transparent;
  border: 1px solid oklch(0.35 0.01 160);
}

.carnet-photo-button.secondary span {
  color: oklch(0.85 0 0);
}

.carnet-photo-button span {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.7rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: oklch(0.9 0 0);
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
  color: oklch(0.8 0 0);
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

.carnet-status-pendiente {
  background-color: oklch(0.4 0.12 60);
  color: oklch(0.98 0 0);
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
</style>

