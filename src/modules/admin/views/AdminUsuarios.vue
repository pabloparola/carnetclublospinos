<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ShieldCheck,
  Users,
  Save,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Mail,
  Database
} from 'lucide-vue-next'
import { ALL_ROLES, DEPORTES, ROLES } from '@/services/auth/permissions'
import { UserAccessService } from '@/services/auth/UserAccessService'
import { SocioService } from '@/modules/carnet/services/SocioService'

const loading = ref(true)
const savingUid = ref(null)
const errorMessage = ref('')
const successMessage = ref('')
const searchQuery = ref('')

const rows = ref([]) // [{ uid, mail, nombre, socioId, roles, deportesAsignados, activo, hasUserDoc }]

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return rows.value
  return rows.value.filter((r) => {
    const text = `${r.nombre} ${r.mail} ${r.uid} ${r.roles.join(' ')}`.toLowerCase()
    return text.includes(q)
  })
})

async function loadData() {
  loading.value = true
  errorMessage.value = ''
  try {
    const [usuarios, socios] = await Promise.all([
      UserAccessService.listUsuarios(),
      SocioService.list()
    ])

    const byUid = new Map()
    for (const u of usuarios) {
      byUid.set(u.uid, {
        ...u,
        roles: [...u.roles],
        deportesAsignados: [...u.deportesAsignados],
        hasUserDoc: true
      })
    }

    for (const s of socios) {
      if (!s.uid) continue
      const fullName = `${s.nombre || ''} ${s.apellido || ''}`.trim()
      if (byUid.has(s.uid)) {
        const existing = byUid.get(s.uid)
        if (!existing.nombre && fullName) existing.nombre = fullName
        if (!existing.socioId) existing.socioId = s.id
      } else {
        byUid.set(s.uid, {
          uid: s.uid,
          mail: s.mail || '',
          nombre: fullName,
          socioId: s.id,
          roles: [ROLES.SOCIO],
          deportesAsignados: [],
          activo: true,
          hasUserDoc: false
        })
      }
    }

    rows.value = Array.from(byUid.values()).sort((a, b) =>
      (a.nombre || a.mail).localeCompare(b.nombre || b.mail)
    )
  } catch (err) {
    errorMessage.value = err.message || 'No se pudieron cargar los usuarios y roles.'
  } finally {
    loading.value = false
  }
}

function toggleRole(row, roleId) {
  const idx = row.roles.indexOf(roleId)
  if (idx === -1) {
    row.roles.push(roleId)
  } else {
    row.roles.splice(idx, 1)
  }
  if (!row.roles.includes(ROLES.MANAGER)) {
    row.deportesAsignados = []
  }
}

function toggleDeporte(row, deporteId) {
  const idx = row.deportesAsignados.indexOf(deporteId)
  if (idx === -1) {
    row.deportesAsignados.push(deporteId)
  } else {
    row.deportesAsignados.splice(idx, 1)
  }
}

async function onSaveRow(row) {
  errorMessage.value = ''
  successMessage.value = ''
  if (row.roles.length === 0) {
    errorMessage.value = 'Cada usuario debe tener al menos un rol asignado.'
    return
  }
  if (row.roles.includes(ROLES.MANAGER) && row.deportesAsignados.length === 0) {
    errorMessage.value = 'El rol Manager requiere seleccionar al menos un deporte (Rugby o Hockey).'
    return
  }

  savingUid.value = row.uid
  try {
    const saved = await UserAccessService.saveUserAccess(row.uid, {
      mail: row.mail,
      nombre: row.nombre,
      socioId: row.socioId,
      roles: row.roles,
      deportesAsignados: row.deportesAsignados,
      activo: row.activo
    })
    row.roles = [...saved.roles]
    row.deportesAsignados = [...saved.deportesAsignados]
    row.hasUserDoc = true
    successMessage.value = `Permisos guardados para ${row.nombre || row.mail}.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudieron guardar los roles.'
  } finally {
    savingUid.value = null
  }
}

onMounted(loadData)
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-6xl space-y-6">
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <ShieldCheck class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Administración • Seguridad RBAC
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Gestión de Usuarios y Roles
            </h1>
            <p class="text-sm text-slate-600">
              Asigná uno o varios roles por usuario y definí el deporte habilitado para Managers / Entrenadores.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            @click="loadData"
          >
            <RefreshCw class="h-4 w-4" />
            Actualizar
          </button>
          <RouterLink
            to="/admin/socios"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Users class="h-4 w-4" />
            Socios
          </RouterLink>
          <RouterLink
            to="/admin/backup"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Database class="h-4 w-4" />
            Backup BD
          </RouterLink>
          <RouterLink
            to="/admin/templates-mail"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Mail class="h-4 w-4" />
            Templates Mail
          </RouterLink>
          <RouterLink
            to="/dashboard"
            class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Mi Carnet
          </RouterLink>
        </div>
      </header>

      <div
        v-if="errorMessage"
        class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        <AlertCircle class="h-4 w-4 shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>

      <div
        v-if="successMessage"
        class="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
      >
        <CheckCircle2 class="h-4 w-4 shrink-0" />
        <span>{{ successMessage }}</span>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div class="relative w-full sm:w-80">
          <Search class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Buscar por nombre, email, UID o rol..."
            class="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
          />
        </div>
      </div>

      <div v-if="loading" class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Cargando usuarios y permisos...
      </div>

      <div v-else-if="filteredRows.length === 0" class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        No se encontraron usuarios.
      </div>

      <div v-else class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <article
          v-for="row in filteredRows"
          :key="row.uid"
          class="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div class="space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h2 class="text-base font-bold text-slate-900">
                  {{ row.nombre || row.mail || row.uid }}
                </h2>
                <p class="text-xs text-slate-500">
                  {{ row.mail }} • UID: {{ row.uid }}
                </p>
              </div>
              <span
                class="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                :class="row.hasUserDoc ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'"
              >
                {{ row.hasUserDoc ? 'Sincronizado' : 'Sin perfil aún' }}
              </span>
            </div>

            <div class="space-y-1.5">
              <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Roles asignados (multi-rol)
              </p>
              <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <label
                  v-for="role in ALL_ROLES"
                  :key="role.id"
                  class="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-2 text-xs hover:bg-slate-50"
                  :class="row.roles.includes(role.id) ? 'border-emerald-400 bg-emerald-50/50' : ''"
                >
                  <input
                    type="checkbox"
                    :checked="row.roles.includes(role.id)"
                    class="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-emerald-700"
                    @change="toggleRole(row, role.id)"
                  />
                  <div>
                    <p class="font-semibold text-slate-900">{{ role.label }}</p>
                    <p class="text-[11px] text-slate-500">{{ role.description }}</p>
                  </div>
                </label>
              </div>
            </div>

            <div
              v-if="row.roles.includes(ROLES.MANAGER)"
              class="space-y-1.5 rounded-xl border border-sky-200 bg-sky-50 p-3"
            >
              <p class="text-xs font-semibold text-sky-900">
                Deportes asignados al Manager / Entrenador
              </p>
              <div class="flex flex-wrap gap-3">
                <label
                  v-for="dep in DEPORTES"
                  :key="dep.id"
                  class="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-sky-950"
                >
                  <input
                    type="checkbox"
                    :checked="row.deportesAsignados.includes(dep.id)"
                    class="h-3.5 w-3.5 rounded border-sky-300 text-sky-700"
                    @change="toggleDeporte(row, dep.id)"
                  />
                  {{ dep.label }}
                </label>
              </div>
            </div>
          </div>

          <div class="flex items-center justify-between border-t border-slate-100 pt-3">
            <label class="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                v-model="row.activo"
                type="checkbox"
                class="h-4 w-4 rounded border-slate-300 text-emerald-700"
              />
              Usuario habilitado
            </label>
            <button
              type="button"
              :disabled="savingUid === row.uid"
              class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
              @click="onSaveRow(row)"
            >
              <Save class="h-4 w-4" />
              {{ savingUid === row.uid ? 'Guardando...' : 'Guardar roles' }}
            </button>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
