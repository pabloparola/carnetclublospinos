<script setup>
import { Trophy, Users, Heart } from 'lucide-vue-next'

const icons = [Trophy, Users, Heart]

const values = [
  {
    title: 'Compromiso',
    description:
      'El compromiso es el contrato invisible que firmamos con el equipo. Es estar ahí cuando el clima no acompaña, es respetar el horario y, sobre todo, es la lealtad hacia el compañero. En el rugby y en el hockey de Los Pinos, entendemos que el éxito de uno es el esfuerzo de todos.',
  },
  {
    title: 'Laburo',
    description:
      'Nada nos fue regalado. El "laburo" es nuestra marca registrada: el trabajo silencioso en cada entrenamiento, la gestión de los socios para mejorar el club y el sacrificio en cada jugada. Creemos en la cultura del esfuerzo; sabemos que el talento sin trabajo no llega a ningún lado, pero el laburo constante siempre da sus frutos.',
  },
  {
    title: 'Pasion',
    description:
      'Es lo que nos hace saltar a la cancha con el corazón latiendo a mil. La pasión es el grito de gol, el tackle salvador y el orgullo de defender nuestros colores. Es ese fuego sagrado que nos une después de cada partido en el tercer tiempo, celebrando la amistad y el amor por el deporte.',
  },
]
</script>

<template>
  <section id="club" class="club-section">
    <div class="club-container">
      <div class="club-header">
        <p class="club-label">Quienes Somos</p>
        <h2 class="club-title">El Club</h2>
        <p class="club-desc">
          En el Club Los Pinos, no solo formamos deportistas; formamos personas. Nuestra identidad se construye día a día sobre tres pilares innegociables que llevamos en la camiseta y en la piel:
        </p>
      </div>

      <div class="club-grid">
        <div
          v-for="(value, index) in values"
          :key="value.title"
          class="club-card group"
        >
          <div class="club-icon-box">
            <component :is="icons[index]" :size="24" />
          </div>
          <h3 class="club-card-title">{{ value.title }}</h3>
          <p class="club-card-desc">{{ value.description }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.club-section {
  font-family: 'Geist', system-ui, sans-serif;
  background-color: var(--background);
  padding-top: 6rem;
  padding-bottom: 6rem;
}

.club-container {
  max-width: 80rem;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
}

.club-header {
  text-align: center;
}

.club-label {
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--primary);
}

.club-title {
  font-family: 'Geist', system-ui, sans-serif;
  margin-top: 0.75rem;
  font-size: 2.25rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  text-transform: uppercase;
  color: var(--foreground);
}
@media (min-width: 768px) {
  .club-title {
    font-size: 3rem;
  }
}

.club-desc {
  font-family: 'Inter', system-ui, sans-serif;
  margin-top: 1rem;
  margin-left: auto;
  margin-right: auto;
  max-width: 42rem;
  font-size: 1rem;
  line-height: 1.625;
  color: var(--muted-foreground);
}

/* Grid: 1 col móvil, 2 cols sm, 3 cols lg */
.club-grid {
  display: grid;
  gap: 1.5rem;
  margin-top: 4rem;
  grid-template-columns: 1fr;
}
@media (min-width: 640px) {
  .club-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (min-width: 1024px) {
  .club-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

.club-card {
  border-radius: 0.5rem;
  border: 1px solid var(--border);
  background-color: var(--card);
  padding: 1.5rem;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.club-card:hover {
  border-color: oklch(0.62 0.19 155 / 0.5);
}

.club-icon-box {
  display: inline-flex;
  height: 3rem;
  width: 3rem;
  align-items: center;
  justify-content: center;
  margin-bottom: 1rem;
  border-radius: 0.375rem;
  background-color: oklch(0.62 0.19 155 / 0.15);
  color: var(--primary);
  transition: background-color 0.2s, color 0.2s;
}
.club-icon-box :deep(svg) {
  width: 1.5rem;
  height: 1.5rem;
  flex-shrink: 0;
  pointer-events: none;
}
.group:hover .club-icon-box {
  background-color: var(--primary);
  color: var(--primary-foreground);
}

.club-card-title {
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 1.125rem;
  font-weight: 700;
  letter-spacing: 0.025em;
  text-transform: uppercase;
  color: var(--foreground);
}

.club-card-desc {
  font-family: 'Inter', system-ui, sans-serif;
  margin-top: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.625;
  color: var(--muted-foreground);
}
</style>
