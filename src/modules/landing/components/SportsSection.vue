<script setup>
import { computed } from 'vue'
import { DEFAULT_SPORT_IMAGES } from '../services/LandingMediaService'

const props = defineProps({
  sportImages: {
    type: Object,
    default: () => DEFAULT_SPORT_IMAGES
  }
})

const BASE_SPORTS = [
  {
    code: 'RUGBY',
    name: 'Rugby',
    defaultImage: '/images/rugby-hero.jpg',
    description:
      'Nuestro plantel de rugby compite en las principales divisiones, con equipos en todas las categorias formativas y mayores. Formamos jugadores con valores, disciplina y espiritu de equipo.',
    categories: ['Infantiles', 'Juveniles', 'Intermedia', 'Primera', 'Veteranos'],
  },
  {
    code: 'HOCKEY',
    name: 'Hockey',
    defaultImage: '/images/hockey-hero.jpg',
    description:
      'El hockey es una de las columnas del club. Con una cancha sintetica de primer nivel, nuestras jugadoras y jugadores se destacan en los torneos regionales y nacionales.',
    categories: ['Escuelita', 'Menores', 'Juveniles', 'Primera', 'Cuarta'],
  },
]

const sports = computed(() =>
  BASE_SPORTS.map((s) => {
    const custom = props.sportImages?.[s.code]
    const customUrl = typeof custom === 'string' ? custom : custom?.url
    return {
      ...s,
      image: customUrl || s.defaultImage
    }
  })
)
</script>

<template>
  <section id="deportes" class="sports-section">
    <div class="sports-container">
      <div class="sports-header">
        <p class="sports-label">Nuestras Disciplinas</p>
        <h2 class="sports-title">Rugby & Hockey</h2>
        <p class="sports-desc">
          Dos pasiones que nos unen como comunidad. Entrenamiento profesional, competencia de alto nivel y formacion integral.
        </p>
      </div>

      <div class="sports-grid">
        <div
          v-for="sport in sports"
          :key="sport.name"
          class="sports-card group"
        >
          <div class="sports-card-image-wrap">
            <img
              :src="sport.image"
              :alt="`${sport.name} en Club Los Pinos`"
              :data-testid="`sport-image-${sport.code}`"
              class="sports-card-image"
            />
            <div class="sports-card-image-overlay" />
            <h3 class="sports-card-title">{{ sport.name }}</h3>
          </div>
          <div class="sports-card-body">
            <p class="sports-card-desc">{{ sport.description }}</p>
            <div class="sports-categories">
              <p class="sports-categories-label">Categorias</p>
              <div class="sports-categories-list">
                <span
                  v-for="cat in sport.categories"
                  :key="cat"
                  class="sports-category-tag"
                >
                  {{ cat }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.sports-section {
  font-family: 'Geist', system-ui, sans-serif;
  background-color: var(--secondary);
  padding-top: 6rem;
  padding-bottom: 6rem;
}

.sports-container {
  max-width: 80rem;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
}

.sports-header {
  text-align: center;
}

.sports-label {
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--primary);
}

.sports-title {
  margin: 0.75rem 0 0;
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 2.25rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  text-transform: uppercase;
  color: var(--foreground);
  text-wrap: balance;
}

@media (min-width: 768px) {
  .sports-title {
    font-size: 3rem;
  }
}

.sports-desc {
  margin: 1rem auto 0;
  max-width: 36rem;
  line-height: 1.625;
  color: var(--muted-foreground);
}

.sports-grid {
  margin-top: 4rem;
  display: grid;
  gap: 2rem;
}

@media (min-width: 768px) {
  .sports-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

.sports-card {
  position: relative;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--border);
  background-color: var(--card);
}

.sports-card-image-wrap {
  position: relative;
  height: 16rem;
  overflow: hidden;
}

.sports-card-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s ease;
}

.group:hover .sports-card-image {
  transform: scale(1.05);
}

.sports-card-image-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(10, 20, 14, 0.8), rgba(10, 20, 14, 0.2));
}

.sports-card-title {
  position: absolute;
  bottom: 1.5rem;
  left: 1.5rem;
  margin: 0;
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 2.25rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #f8fafc;
}

.sports-card-body {
  padding: 1.5rem;
}

.sports-card-desc {
  margin: 0;
  line-height: 1.625;
  color: var(--muted-foreground);
}

.sports-categories {
  margin-top: 1.5rem;
}

.sports-categories-label {
  margin: 0 0 0.75rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--primary);
}

.sports-categories-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.sports-category-tag {
  padding: 0.25rem 0.75rem;
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.025em;
  text-transform: uppercase;
  color: var(--muted-foreground);
  background-color: var(--secondary);
  border: 1px solid var(--border);
  border-radius: 0.375rem;
}
</style>
