<script setup>
import { onMounted, ref } from 'vue'
import Navbar from '../components/Navbar.vue'
import HeroSection from '../components/HeroSection.vue'
import BenefitsSection from '../components/BenefitsSection.vue'
import ClubSection from '../components/ClubSection.vue'
import HistoriaSection from '../components/HistoriaSection.vue'
import SportsSection from '../components/SportsSection.vue'
import ContactSection from '../components/ContactSection.vue'
import Footer from '../components/Footer.vue'
import {
  LandingMediaService,
  getCachedLandingMedia
} from '../services/LandingMediaService'

const media = ref(getCachedLandingMedia())

onMounted(async () => {
  try {
    media.value = await LandingMediaService.getLandingMedia()
  } catch {
    // Mantener defaults o caché local si Firestore no responde
  }
})
</script>

<template>
  <div class="landing">
    <Navbar />
    <HeroSection :hero-images="media.heroImages" />
    <BenefitsSection />
    <ClubSection />
    <HistoriaSection />
    <SportsSection :sport-images="media.deportes" />
    <ContactSection />
    <Footer />
  </div>
</template>
