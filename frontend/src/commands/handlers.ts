import type { CommandHandler, CommandName } from '../types/command'
import { useChannels } from '../states/channels'
import { act } from '../states/chat'

export const handlers: Record<CommandName, CommandHandler> = {
  help: () => ({ showHelp: true }),
  list: () => ({ showMembers: true }),
  quit: (_args, ctx) => ({ confirmDelete: ctx.channelId! }),
  cancel: (_args, ctx) =>
    useChannels().isAdmin(ctx.channelId!) ? { confirmDelete: ctx.channelId! } : act('cancel', ctx.channelId!),
  join: (args) => act('join', undefined, args),
  invite: (args, ctx) => act('invite', ctx.channelId!, args),
  revoke: (args, ctx) => act('revoke', ctx.channelId!, args),
  kick: (args, ctx) => act('kick', ctx.channelId!, args),
}
