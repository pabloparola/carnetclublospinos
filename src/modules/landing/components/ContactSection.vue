<script setup>
import { MapPin, Phone, Mail, Clock } from 'lucide-vue-next'

const contactInfo = [
  {
    icon: MapPin,
    label: 'Direccion',
    value: 'Joaquín V. González (Ex. J. B. Justo) Nº 250 – La Lonja – Partido de Pilar, Buenos Aires',
  },
  {
    icon: Phone,
    label: 'Telefono',
    value: '+54 11 6287 4825',
  },
  {
    icon: Mail,
    label: 'Email',
    value: 'info@clublospinos.com.ar',
  },
  {
    icon: Clock,
    label: 'Horarios',
    value: 'Lunes a Jueves de 18:00 a 22:00, Sabados y Domingos de 9:00 a 18:00',
  },
]
</script>

<template>
  <section id="contacto" class="contact-section">
    <div class="contact-container">
      <div class="contact-header">
        <p class="contact-label">Contacto</p>
        <h2 class="contact-title">Visitanos</h2>
        <p class="contact-desc">
          Acercate al club o escribinos. Estamos para ayudarte con cualquier consulta.
        </p>
      </div>

      <div class="contact-grid">
        <div
          v-for="info in contactInfo"
          :key="info.label"
          class="contact-card"
        >
          <div class="contact-icon-wrapper">
            <component :is="info.icon" :size="20" />
          </div>
          <p class="contact-card-label">{{ info.label }}</p>
          <p class="contact-card-value">
            {{ info.value }}
          </p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.contact-section {
  font-family: 'Geist', system-ui, sans-serif;
  background-color: var(--background);
  padding-top: 6rem;
  padding-bottom: 6rem;
}

.contact-container {
  max-width: 80rem;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
}

.contact-header {
  text-align: center;
}

.contact-label {
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--primary);
}

.contact-title {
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
  .contact-title {
    font-size: 3rem;
  }
}

.contact-desc {
  margin: 1rem auto 0;
  max-width: 36rem;
  line-height: 1.625;
  color: var(--muted-foreground);
}

.contact-grid {
  margin-top: 4rem;
  display: grid;
  gap: 1.5rem;
}

@media (min-width: 640px) {
  .contact-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .contact-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.contact-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  border-radius: 0.5rem;
  border: 1px solid var(--border);
  background-color: var(--card);
  padding: 1.5rem;
}

.contact-icon-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  margin-bottom: 1rem;
  border-radius: 0.5rem;
  background-color: color-mix(in srgb, var(--primary) 10%, transparent);
  color: var(--primary);
}

.contact-card-label {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--primary);
}

.contact-card-value {
  margin: 0.5rem 0 0;
  font-size: 0.875rem;
  color: var(--muted-foreground);
}
</style>

