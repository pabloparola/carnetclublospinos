<template>
  <section id="historia" class="historia-section">
    <div class="historia-container">
      <div class="historia-header">
        <p class="historia-label">Nuestra Historia</p>
        <h2 class="historia-title">70 Años de Amistad y Deporte</h2>
      </div>

      <div class="historia-content">
        <p>
          Fundado el 13 de febrero de 1953, nuestro club cumplió hace poco 70 años de historia.
          Eran otras épocas, otro entorno, otra realidad cuando se creó con el único objetivo de
          fomentar la amistad a través de la práctica del rugby.
        </p>
        <p>
          El 17 de mayo de 1970 habilitamos el predio donde hoy nos ubicamos como nuestro campo de
          deportes. En esas épocas, Los Pinos era el lugar donde muchos chicos provenientes de la
          Ciudad de Buenos Aires encontraban su espacio para desarrollar la práctica del rugby.
        </p>
        <p>
          Años más tarde, en 1986, iniciamos oficialmente el desarrollo del hockey, ofreciendo una
          alternativa deportiva para todas las chicas y jóvenes mujeres de las familias del club.
        </p>
        <p>
          El Club Los Pinos es una asociación civil sin fines de lucro, reconocida como entidad de
          bien público por la Municipalidad de Pilar y como club de barrio por el Gobierno de la
          Provincia de Buenos Aires. Desde 1954 en rugby y 1986 en hockey, participamos
          ininterrumpidamente de los torneos oficiales de cada deporte.
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.historia-section {
  font-family: 'Geist', system-ui, sans-serif;
  background-color: var(--background);
  padding-top: 5rem;
  padding-bottom: 5rem;
}

.historia-container {
  max-width: 80rem;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
}

.historia-header {
  text-align: center;
}

.historia-label {
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--primary);
}

.historia-title {
  margin: 0.75rem 0 0;
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 2rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  text-transform: uppercase;
  color: var(--foreground);
}

@media (min-width: 768px) {
  .historia-title {
    font-size: 2.5rem;
  }
}

.historia-content {
  margin-top: 2.5rem;
  max-width: 48rem;
  margin-left: auto;
  margin-right: auto;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.95rem;
  line-height: 1.8;
  color: var(--muted-foreground);
}

.historia-content p + p {
  margin-top: 1rem;
}
</style>

