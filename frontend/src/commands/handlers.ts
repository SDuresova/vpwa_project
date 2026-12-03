import type { CommandHandler, CommandName } from '../types/command'
import { useChannels } from '../states/channels'
import { api } from '../services/api'
import { loadChannels } from '../states/chat'

// "@peter" aj "peter" → "peter"
function nick(args: string[]) {
  const first = args[0] || ''
  return first.replace(/^@/, '')
}

export const handlers: Record<CommandName, CommandHandler> = {
  // /help → otvor napovedu
  help: () => {
    return { showHelp: true }
  },

  // /list  otvor zoznam clenov
  list: () => {
    return { showMembers: true }
  },

  // /quit → najprv sa opytaj "naozaj zrusit?"
  quit: (_args, ctx) => {
    return { confirmDelete: ctx.channelId! }
  },

  // /cancel → opustit kanal
  cancel: async (_args, ctx) => {
    // spravca => kanal zanikne, tak sa najprv opytaj
    if (useChannels().isAdmin(ctx.channelId!)) {
      return { confirmDelete: ctx.channelId! }
    }

    // ostatni => odchod z kanala
    const response = await api.post(`/channels/${ctx.channelId}/leave`)
    await loadChannels()   // obnov moj zoznam kanalov
    return { message: response.data.message }
  },

  // /join meno [private]
  join: async (args) => {
    const name = args[0]
    const type = args[1] === 'private' ? 'private' : 'public'

    const response = await api.post('/channels/join', { name, type })
    await loadChannels()

    const channel = response.data   // backend vrati kanal { id, name, ... }
    return { navigateTo: channel.id, message: `Si v #${channel.name}.` }   // prepni sa nan
  },

  // /invite nick
  invite: async (args, ctx) => {
    const response = await api.post(`/channels/${ctx.channelId}/invite`, { name: nick(args) })
    await loadChannels()
    return { message: response.data.message }   // napr. "Pozval si @tester2."
  },

  // /revoke nick
  revoke: async (args, ctx) => {
    const response = await api.post(`/channels/${ctx.channelId}/revoke`, { name: nick(args) })
    await loadChannels()
    return { message: response.data.message }   // napr. "Odobral si @tester2."
  },

  // /kick nick
  kick: async (args, ctx) => {
    const response = await api.post(`/channels/${ctx.channelId}/kick`, { name: nick(args) })
    await loadChannels()
    return { message: response.data.message }   // napr. "Hlas zaznamenany (1/3)."
  },
}