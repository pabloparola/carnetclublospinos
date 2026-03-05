<template>
  <footer class="footer">
    <div class="footer-container">
      <div class="footer-inner">
        <div class="footer-brand">
          <img
            src="/images/logo-los-pinos.png"
            alt="Club Los Pinos"
            class="footer-logo"
          />
          <div>
            <p class="footer-title">Club Los Pinos</p>
            <p class="footer-subtitle">Rugby &amp; Hockey</p>
          </div>
        </div>

        <nav class="footer-nav">
          <a href="#inicio" class="footer-link">Inicio</a>
          <a href="#deportes" class="footer-link">Deportes</a>
          <a href="#club" class="footer-link">El Club</a>
          <a href="#contacto" class="footer-link">Contacto</a>
        </nav>

        <p class="footer-copy">
          Club Los Pinos. Todos los derechos reservados.
        </p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  border-top: 1px solid var(--border);
  background-color: var(--secondary);
  padding-top: 3rem;
  padding-bottom: 3rem;
}

.footer-container {
  max-width: 80rem;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
}

.footer-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
}

@media (min-width: 768px) {
  .footer-inner {
    flex-direction: row;
    justify-content: space-between;
  }
}

.footer-brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.footer-logo {
  width: 2.5rem;
  height: 2.5rem;
  object-fit: contain;
}

.footer-title {
  margin: 0;
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--foreground);
}

.footer-subtitle {
  margin: 0.125rem 0 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted-foreground);
}

.footer-nav {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.footer-link {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8125rem;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted-foreground);
  text-decoration: none;
  transition: color 150ms ease;
}

.footer-link:hover {
  color: var(--primary);
}

.footer-copy {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.75rem;
  color: var(--muted-foreground);
  text-align: center;
}
</style>

