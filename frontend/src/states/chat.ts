import { ref } from 'vue'
import { api } from '../services/api'
import type { Channel } from '../types/channel'
import type { Member } from '../types/member'
import type { Message } from '../types/message'
import type { CommandResult } from '../types/command'


export const channelData = ref<Channel[]>([])
export const invitationData = ref<Channel[]>([])
export const userData = ref<Member[]>([])
export const messageData = ref<Message[]>([])
export const syncError = ref('')
const incoming = new Set<(message: Message) => void>()

// vymaz vsetky data (pri prihlaseni / odhlaseni)
export function resetChat() {
  channelData.value = []
  invitationData.value = []
  userData.value = []
  messageData.value = []
  syncError.value = ''
}

// stiahni vsetko, co appka potrebuje
export async function refreshChat() {
  await loadChannels()
  await loadUsers()
}

export async function act(action: string, channelId?: number, args: string[] = []) {
  const { data } = await api.post<CommandResult & { banned?: boolean; votes?: number }>('/chat/action', { action, channelId, args })
  await refreshChat()
  return data
}
export const onIncoming = (fn: (message: Message) => void) => {
  incoming.add(fn)
  return () => { incoming.delete(fn) }
}

export async function loadChannels() {
  const { data } = await api.get<Channel[]>('/channels')
  channelData.value = data.filter((c) => !c.invited)   // moje kanaly
  invitationData.value = data.filter((c) => c.invited) // pozvanky
}


// sprava z backendu => tvar, aky pozna frontend (mentionedUsers z textu na pole)
function toMessage(raw: any): Message {
  return {
    id: raw.id,
    channelId: raw.channelId,
    authorId: raw.authorId,
    content: raw.content,
    createdAt: raw.createdAt,
    mentionedUsers: JSON.parse(raw.mentionedUsers || '[]'),
  }
}

// stiahni spravy jedneho kanala
export async function loadMessages(channelId: number) {
  const { data } = await api.get<any[]>(`/channels/${channelId}/messages`)
  const others = messageData.value.filter((m) => m.channelId !== channelId)   // spravy ostatnych kanalov nechaj
  messageData.value = [...others, ...data.map(toMessage)]                     // a pridaj nove pre tento kanal
}

// nova sprava (zo socketu alebo po odoslani)
export function addMessage(raw: any) {
  const message = toMessage(raw)
  if (messageData.value.some((m) => m.id === message.id)) return   // uz ju mam, nepridavaj 2x
  messageData.value = [...messageData.value, message]
  incoming.forEach((fn) => fn(message))                            // daj vediet notifikaciam
}

// stiahni userov z noveho backendu
export async function loadUsers() {
  const { data } = await api.get<Member[]>('/account/users')
  userData.value = data
}

// stiahni vsetko znova, aj spravy vsetkych mojich kanalov (po navrate z offline)
export async function reloadAll() {
  await refreshChat()   // kanaly a useri
  for (const channel of channelData.value) {
    await loadMessages(channel.id)   // spravy kazdeho kanala
  }
}