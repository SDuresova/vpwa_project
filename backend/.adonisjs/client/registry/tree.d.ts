/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  auth: {
    newAccount: {
      store: typeof routes['auth.new_account.store']
    }
    accessTokens: {
      store: typeof routes['auth.access_tokens.store']
    }
  }
  profile: {
    profile: {
      show: typeof routes['profile.profile.show']
      update: typeof routes['profile.profile.update']
      status: typeof routes['profile.profile.status']
      users: typeof routes['profile.profile.users']
    }
    accessTokens: {
      destroy: typeof routes['profile.access_tokens.destroy']
    }
  }
  chat: {
    index: typeof routes['chat.index']
    action: typeof routes['chat.action']
    message: typeof routes['chat.message']
  }
  channels: {
    index: typeof routes['channels.index']
    store: typeof routes['channels.store']
    leave: typeof routes['channels.leave']
    destroy: typeof routes['channels.destroy']
    join: typeof routes['channels.join']
    invite: typeof routes['channels.invite']
    revoke: typeof routes['channels.revoke']
    kick: typeof routes['channels.kick']
    members: typeof routes['channels.members']
  }
  messages: {
    index: typeof routes['messages.index']
    store: typeof routes['messages.store']
  }
}
