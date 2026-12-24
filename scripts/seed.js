import 'dotenv/config'
import { db } from '../src/firebase.js'
import {
  addDoc,
  collection,
  getDocs,
  query,
  where
} from 'firebase/firestore'
import { Actividad } from '../src/modules/carnet/models/Actividad.js'

const actividadesBase = [
  {
    codigo: 'RUGBY',
    nombre: 'Rugby',
    descripcion: 'Actividad principal de rugby del club',
    tipo: 'Rugby',
    estado: 'activa',
    requiereAdicional: false,
    deportePrincipal: 'Rugby'
  },
  {
    codigo: 'HOCKEY',
    nombre: 'Hockey',
    descripcion: 'Actividad principal de hockey del club',
    tipo: 'Hockey',
    estado: 'activa',
    requiereAdicional: false,
    deportePrincipal: 'Hockey'
  },
  {
    codigo: 'ACTIVO',
    nombre: 'Socio Activo',
    descripcion: 'Socios activos sin actividad deportiva específica',
    tipo: 'Activo',
    estado: 'activa',
    requiereAdicional: false,
    deportePrincipal: ''
  },
  {
    codigo: 'ADHERENTE',
    nombre: 'Socio Adherente',
    descripcion: 'Socios adherentes con beneficios reducidos',
    tipo: 'Adherente',
    estado: 'activa',
    requiereAdicional: false,
    deportePrincipal: '',
    permiteDeporte: false,
    cobraCuota: true
  },
  {
    codigo: 'COLABORADOR',
    nombre: 'Colaborador',
    descripcion: 'Colaboradores del club (no habilitados para actividades deportivas, exentos de cuota)',
    tipo: 'Colaborador',
    estado: 'activa',
    requiereAdicional: false,
    deportePrincipal: '',
    permiteDeporte: false,
    cobraCuota: false
  }
]

async function ensureActividad(activityData) {
  const actividadesCol = collection(db, 'actividades')
  const q = query(actividadesCol, where('codigo', '==', activityData.codigo))
  const snapshot = await getDocs(q)

  if (!snapshot.empty) {
    const existing = snapshot.docs[0]
    console.log(`Actividad ya existe: ${activityData.codigo} (id=${existing.id})`)
    return new Actividad({ id: existing.id, ...existing.data() })
  }

  const actividad = new Actividad(activityData)
  const { id, ...payload } = actividad.toFirestore()
  const docRef = await addDoc(actividadesCol, payload)
  console.log(`Actividad creada: ${activityData.codigo} (id=${docRef.id})`)
  return new Actividad({ id: docRef.id, ...activityData })
}

export async function seedActividades() {
  for (const actividad of actividadesBase) {
    // eslint-disable-next-line no-await-in-loop
    await ensureActividad(actividad)
  }
}

export async function seedAll() {
  console.log('Iniciando seeder...')
  await seedActividades()
  // Aquí se pueden agregar más seeders (socios de prueba, tarifas, etc.)
  console.log('Seeder completado.')
}

// Ejecutar siempre cuando se llame con `node scripts/seed.js` (via npm run seed)
seedAll()
  .then(() => {
    // eslint-disable-next-line no-process-exit
    process.exit(0)
  })
  .catch((err) => {
    console.error('Error al ejecutar el seeder:', err)
    // eslint-disable-next-line no-process-exit
    process.exit(1)
  })

