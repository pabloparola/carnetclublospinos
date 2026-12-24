import { computed, ref } from 'vue'
import { UserAccessService } from '@/services/auth/UserAccessService'
import {
  ROLES,
  canManageSport as checkManageSport,
  hasAnyRole as checkAnyRole,
  hasPermission as checkPermission,
  hasRole as checkRole
} from '@/services/auth/permissions'

const profile = ref(null)
const loadedUid = ref(null)
const loading = ref(false)

export async function loadUserAccess(firebaseUser, { force = false } = {}) {
  if (!firebaseUser?.uid) {
    clearUserAccess()
    return null
  }
  if (!force && loadedUid.value === firebaseUser.uid && profile.value) {
    return profile.value
  }

  loading.value = true
  try {
    let docProfile = await UserAccessService.getByUid(firebaseUser.uid)
    if (!docProfile) {
      try {
        docProfile = await UserAccessService.ensureSocioProfile({
          uid: firebaseUser.uid,
          mail: firebaseUser.email || ''
        })
      } catch {
        docProfile = {
          uid: firebaseUser.uid,
          mail: firebaseUser.email || '',
          nombre: '',
          socioId: '',
          roles: [ROLES.SOCIO],
          deportesAsignados: [],
          activo: true
        }
      }
    }
    profile.value = docProfile
    loadedUid.value = firebaseUser.uid
    return docProfile
  } finally {
    loading.value = false
  }
}

export function clearUserAccess() {
  profile.value = null
  loadedUid.value = null
}

export function useUserAccess() {
  const roles = computed(() => profile.value?.roles || [])
  const deportesAsignados = computed(() => profile.value?.deportesAsignados || [])

  return {
    profile,
    roles,
    deportesAsignados,
    loading,
    loadUserAccess,
    clearUserAccess,
    hasRole: (role) => checkRole(roles.value, role),
    hasAnyRole: (allowed) => checkAnyRole(roles.value, allowed),
    can: (permission) => checkPermission(roles.value, permission),
    canManageSport: (deporte) => checkManageSport(profile.value, deporte)
  }
}
