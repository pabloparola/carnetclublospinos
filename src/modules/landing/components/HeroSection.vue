<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { DEFAULT_HERO_IMAGES } from '../services/LandingMediaService'

const props = defineProps({
  heroImages: {
    type: Array,
    default: () => DEFAULT_HERO_IMAGES
  }
})

const stats = [
  { value: '73+', label: 'Años de historia' },
  { value: '300+', label: 'Socios activos' },
  { value: '2', label: 'Disciplinas' },
  { value: '20+', label: 'Equipos' },
]

const slides = computed(() => {
  const list = Array.isArray(props.heroImages) && props.heroImages.length > 0
    ? props.heroImages
    : DEFAULT_HERO_IMAGES
  return list.map((item) =>
    typeof item === 'string'
      ? { url: item, alt: 'Instalaciones Club Los Pinos' }
      : { url: item.url, alt: item.alt || 'Instalaciones Club Los Pinos' }
  )
})

const currentIndex = ref(0)
let slideTimer = null

function startRotation() {
  if (slideTimer) {
    clearInterval(slideTimer)
    slideTimer = null
  }
  if (slides.value.length > 1) {
    slideTimer = setInterval(() => {
      currentIndex.value = (currentIndex.value + 1) % slides.value.length
    }, 6000)
  }
}

watch(
  () => slides.value.length,
  (len) => {
    if (currentIndex.value >= len) currentIndex.value = 0
    startRotation()
  }
)

onMounted(startRotation)
onBeforeUnmount(() => {
  if (slideTimer) {
    clearInterval(slideTimer)
    slideTimer = null
  }
})
</script>

<template>
  <section id="inicio" class="hero-section">
    <!-- Background Image(s) -->
    <img
      v-for="(slide, idx) in slides"
      :key="`${slide.url}-${idx}`"
      :src="slide.url"
      :alt="slide.alt"
      data-testid="hero-bg-image"
      class="hero-bg"
      :class="{ 'hero-bg-active': idx === currentIndex }"
    />
    <!-- Overlay -->
    <div class="hero-overlay" />

    <div class="hero-content">
      <img
        src="/images/logo-los-pinos.png"
        alt="Escudo Club Los Pinos"
        class="hero-logo"
      />
      <h1 class="hero-title">Club Los Pinos</h1>
      <p class="hero-desc">
        Tradicion, pasion y deporte. Formando deportistas y construyendo comunidad desde nuestros inicios en Rugby y Hockey.
      </p>

      <div class="hero-buttons">
        <RouterLink to="/registro" class="hero-btn-primary">Hacete Socio</RouterLink>
        <a href="#deportes" class="hero-btn-outline">Conoce Nuestros Deportes</a>
      </div>

      <!-- Stats strip -->
      <div class="hero-stats">
        <div v-for="stat in stats" :key="stat.label" class="hero-stat">
          <p class="hero-stat-value">{{ stat.value }}</p>
          <p class="hero-stat-label">{{ stat.label }}</p>
        </div>
      </div>
    </div>

    <!-- Indicators when multiple hero photos -->
    <div v-if="slides.length > 1" class="hero-dots" aria-label="Fotos de portada">
      <button
        v-for="(slide, idx) in slides"
        :key="`dot-${idx}`"
        type="button"
        class="hero-dot"
        :class="{ 'hero-dot-active': idx === currentIndex }"
        :aria-label="`Ver foto ${idx + 1}`"
        @click="currentIndex = idx"
      />
    </div>

    <!-- Scroll indicator -->
    <div class="hero-scroll">
      <div class="hero-scroll-track">
        <div class="hero-scroll-dot" />
      </div>
    </div>
  </section>
</template>

<style scoped>

.hero-section {
  position: relative;
  height: calc(100vh - 3.5rem);
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding-top: 3.5rem;
  box-sizing: border-box;
}

.hero-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity 0.9s ease-in-out;
}

.hero-bg-active {
  opacity: 1;
}

.hero-dots {
  position: absolute;
  bottom: 4.25rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 20;
  display: flex;
  gap: 0.5rem;
}

.hero-dot {
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 9999px;
  border: 1px solid rgba(248, 250, 252, 0.7);
  background-color: rgba(15, 23, 42, 0.45);
  cursor: pointer;
  padding: 0;
  transition: background-color 0.2s, transform 0.2s;
}

.hero-dot-active {
  background-color: #4ade80;
  border-color: #4ade80;
  transform: scale(1.2);
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background-color: oklch(0.12 0.005 160 / 0.75);
}

.hero-content {
  position: relative;
  z-index: 10;
  max-width: 64rem;
  margin-left: auto;
  margin-right: auto;
  padding: 0 1.5rem;
  text-align: center;
}

.hero-logo {
  margin-left: auto;
  margin-right: auto;
  margin-bottom: 1rem;
  height: 7rem;
  width: 7rem;
  object-fit: contain;
}
@media (min-width: 768px) {
  .hero-logo {
    height: 8rem;
    width: 8rem;
  }
}

.hero-title {
  margin: 0;
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 3rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  text-transform: uppercase;
  color: #f8fafc;
  text-wrap: balance;
}
@media (min-width: 768px) {
  .hero-title {
    font-size: 4.375rem;
  }
}
@media (min-width: 1024px) {
  .hero-title {
    font-size: 5rem;
  }
}

.hero-desc {
  margin-top: 0.5rem;
  margin-left: auto;
  margin-right: auto;
  max-width: 42rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 1.125rem;
  line-height: 1.625;
  color: #cbd5e1;
}
@media (min-width: 768px) {
  .hero-desc {
    font-size: 1.25rem;
  }
}

.hero-buttons {
  margin-top: 2.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
}
@media (min-width: 640px) {
  .hero-buttons {
    flex-direction: row;
  }
}

.hero-btn-primary {
  display: inline-flex;
  align-items: center;
  padding: 0.875rem 2rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--primary-foreground);
  text-decoration: none;
  background-color: var(--primary);
  border-radius: 0.375rem;
  transition: opacity 0.2s;
}
.hero-btn-primary:hover {
  opacity: 0.9;
}

.hero-btn-outline {
  display: inline-flex;
  align-items: center;
  padding: 0.875rem 2rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #f8fafc;
  text-decoration: none;
  background-color: rgba(15, 23, 42, 0.25);
  border: 1px solid rgba(248, 250, 252, 0.45);
  border-radius: 0.375rem;
  transition: border-color 0.2s, color 0.2s, background-color 0.2s;
}
.hero-btn-outline:hover {
  border-color: #4ade80;
  color: #4ade80;
}

.hero-stats {
  margin-top: 2rem;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1.5rem;
}
@media (min-width: 768px) {
  .hero-stats {
    grid-template-columns: repeat(4, 1fr);
  }
}

.hero-stat {
  text-align: center;
}

.hero-stat-value {
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 1.875rem;
  font-weight: 700;
  color: #4ade80;
}
@media (min-width: 768px) {
  .hero-stat-value {
    font-size: 2.25rem;
  }
}

.hero-stat-label {
  margin-top: 0.25rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.75rem;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #cbd5e1;
}

.hero-scroll {
  position: absolute;
  bottom: 2rem;
  left: 50%;
  transform: translateX(-50%);
}

.hero-scroll-track {
  display: flex;
  height: 1.25rem;
  width: 0.3125rem;
  align-items: flex-start;
  justify-content: center;
  border: 2px solid oklch(0.65 0 0 / 0.4);
  border-radius: 9999px;
  padding: 0.25rem;
}

.hero-scroll-dot {
  width: 0.25rem;
  height: 0.5rem;
  border-radius: 9999px;
  background-color: var(--primary);
  animation: hero-bounce 1.5s ease-in-out infinite;
}

@keyframes hero-bounce {
  0%, 100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(0.25rem);
  }
}
</style>
