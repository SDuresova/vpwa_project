import { readonly } from 'vue'
import { api } from '../services/api'
import { messageData, refreshChat, onIncoming } from './chat'
import { useChannels } from './channels'
import { addMessage } from './chat'
export function useMessages() {
  return {
    forChannel: (id: number) => readonly(useChannels().isJoined(id) ? messageData.value.filter(m => m.channelId === id) : []),
    onIncoming,
    send: async (channelId: number, content: string) => {
      const { data } = await api.post(`/channels/${channelId}/messages`, { content })
      addMessage(data)
      return data
    },
    removeChannel: (id: number) => { messageData.value = messageData.value.filter(m => m.channelId !== id) }
  }
}
