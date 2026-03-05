<script setup>
import { Check } from 'lucide-vue-next'

const benefits = [
  'Acceso a todas las instalaciones del club',
  'Participacion en entrenamientos y competencias',
  'Descuentos en indumentaria oficial',
  'Uso de vestuarios y espacios sociales',
  'Acceso a eventos y actividades del club',
  'Acceso prioritario a giras y torneos',
]
</script>

<template>
  <section id="beneficios" class="benefits-section">
    <div class="benefits-container">
      <div class="benefits-layout">
        <div class="benefits-copy">
          <p class="benefits-label">Membresia</p>
          <h2 class="benefits-title">Beneficios de ser socio</h2>
          <p class="benefits-desc">
            Sumate a la familia de Club Los Pinos y disfruta de todos los beneficios que tenemos para vos y tu familia.
          </p>

          <div class="benefits-actions">
            <a href="#registro" class="benefits-btn-primary">
              Registrarme
            </a>
            <a href="#ingreso" class="benefits-btn-secondary">
              Ya soy socio - Ingresar
            </a>
          </div>
        </div>

        <div class="benefits-card">
          <ul class="benefits-list">
            <li
              v-for="benefit in benefits"
              :key="benefit"
              class="benefits-item"
            >
              <span class="benefits-icon">
                <Check :size="12" />
              </span>
              <span class="benefits-text">
                {{ benefit }}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.benefits-section {
  font-family: 'Geist', system-ui, sans-serif;
  background-color: var(--secondary);
  padding-top: 6rem;
  padding-bottom: 6rem;
}

.benefits-container {
  max-width: 80rem;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
}

.benefits-layout {
  display: grid;
  gap: 3rem;
  align-items: center;
}

@media (min-width: 1024px) {
  .benefits-layout {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.benefits-label {
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--primary);
}

.benefits-title {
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
  .benefits-title {
    font-size: 3rem;
  }
}

.benefits-desc {
  margin: 1rem 0 0;
  max-width: 32rem;
  line-height: 1.625;
  color: var(--muted-foreground);
}

.benefits-actions {
  margin-top: 2rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

@media (min-width: 640px) {
  .benefits-actions {
    flex-direction: row;
  }
}

.benefits-btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.875rem 2.5rem;
  border-radius: 0.375rem;
  background-color: var(--primary);
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--primary-foreground);
  text-decoration: none;
  transition: background-color 150ms ease;
}

.benefits-btn-primary:hover {
  background-color: color-mix(in srgb, var(--primary) 90%, black);
}

.benefits-btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.875rem 2.5rem;
  border-radius: 0.375rem;
  border: 1px solid var(--border);
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--foreground);
  text-decoration: none;
  transition: border-color 150ms ease, color 150ms ease;
}

.benefits-btn-secondary:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.benefits-card {
  border-radius: 0.5rem;
  border: 1px solid var(--border);
  background-color: var(--card);
  padding: 2rem;
}

.benefits-list {
  display: grid;
  gap: 1rem;
}

@media (min-width: 640px) {
  .benefits-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.benefits-item {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}

.benefits-icon {
  margin-top: 0.125rem;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.25rem;
  height: 1.25rem;
  flex-shrink: 0;
  border-radius: 999px;
  background-color: color-mix(in srgb, var(--primary) 10%, transparent);
  color: var(--primary);
}

.benefits-text {
  font-size: 0.875rem;
  line-height: 1.625;
  color: var(--muted-foreground);
}
</style>

