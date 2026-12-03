import { computed, readonly, ref } from 'vue'
import type { Profile } from '../types/profile'
import type { UserStatus } from '../types/member'
import { api } from '../services/api'
import { useDrafts } from './drafts'
import { disconnectSocket, connectSocket } from '@/services/socket'
import { reloadAll } from './chat'

const empty = (): Profile => ({ id: 0, firstName: '', lastName: '', nickname: '', email: '', status: 'offline' })
const profile = ref<Profile>(empty())
const isLoggedIn = ref(false)
let restoring: Promise<void> | undefined
let restored = false
const fullName = computed(() => `${profile.value.firstName} ${profile.value.lastName}`.trim())
const initials = computed(() => ((profile.value.firstName[0] || profile.value.nickname[0] || '?') + (profile.value.lastName[0] || '')).toUpperCase())

function clear() {
  disconnectSocket() // odpoj socket
  sessionStorage.removeItem('vpwa-token')
  profile.value = empty()
  isLoggedIn.value = false
  useDrafts().clear()
}
window.addEventListener('vpwa-unauthorized', clear)

async function restore() {
  if (restored) return
  if (!restoring) restoring = (async () => {
    if (sessionStorage.getItem('vpwa-token')) {
      const { data } = await api.get<Profile>('/account/profile')
      profile.value = data
      isLoggedIn.value = true
      connectSocket() // pripoj socket
    }
    restored = true
  })().finally(() => { restoring = undefined })
  return restoring
}
async function login(nickname: string, password: string) {
  const { data } = await api.post('/auth/login', { nickname, password })
  sessionStorage.setItem('vpwa-token', data.token)
  profile.value = data.user
  isLoggedIn.value = true
  restored = true
  connectSocket() // connect socket
}
async function logout() {
  await api.post('/account/logout')
  clear()
}

// update profilu, vezme nove zmeny a spoji ich
async function updateProfile(changes: Partial<Omit<Profile, 'id'>>) {
  // ak sa meni stav => cez setStatus (posle socket + po offline dotiahne spravy)
  if (changes.status && changes.status !== profile.value.status) {
    await setStatus(changes.status)
  }

  // ostatne zmeny (meno, nick...) => ako doteraz
  const { status, ...rest } = changes
  if (Object.keys(rest).length === 0) return   // nic ine sa nemeni => hotovo

  const { data } = await api.patch<Profile>('/account/profile', { ...profile.value, ...rest })
  profile.value = data
}

// nove backend volanie na status
async function setStatus(status: UserStatus) {
  const wasOffline = profile.value.status === 'offline'   // bol som offline?
  await api.patch('/account/status', { status })
  profile.value.status = status

  // z offline na online/dnd => dotiahni, co som zmeskal
  if (wasOffline && status !== 'offline') await reloadAll()
}


// export vsetkeho
export function useAuth() {
  return { profile: readonly(profile), isLoggedIn: readonly(isLoggedIn), fullName, initials, login, logout, restore, updateProfile, setStatus }
}