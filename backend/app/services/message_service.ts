import { DateTime } from 'luxon'
import Message from '#models/message'
import type User from '#models/user'
import { requireMember, deleteExpiredChannels } from '#services/channel_service'
import db from '@adonisjs/lucid/services/db'
import Ws from '#services/ws'


// posli spravu
export async function sendMessage(user: User, channelId: number, content: string) {
  await deleteExpiredChannels()
  const channel = await requireMember(user, channelId)   // kontrola ci si clen

  // vytiahni z textu vsetky @nicky
  const nicknames = [...content.matchAll(/@([a-zA-Z0-9_-]+)/g)].map((match) => match[1])

  // najdi ich id, ale olen tych, ktori su v tom kanali
  const mentioned = nicknames.length
  ? await db
      .from('users')
      .join('channel_members', 'users.id', 'channel_members.user_id')
      .where('channel_members.channel_id', channel.id)
      .whereIn('users.nickname', nicknames)
      .select('users.id')
  : []

  const message = await Message.create({
    channelId: channel.id,
    authorId: user.id,
    content,
    mentionedUsers: JSON.stringify(mentioned.map((u) => u.id)),   // id označených, napr. "[5,7]"
  })

  channel.lastMessageAt = DateTime.utc()   // update aktivity, aby sa nevymazal 
  await channel.save()

  // dotiahni autora (nick, stav), aby ho frontend vedel zobraziť
  await message.load('author', (q) => q.select('id', 'nickname', 'status'))

  // najdi vsetkyhc, co nie su offline
  const members = await db
    .from('channel_members')
    .join('users', 'users.id', 'channel_members.user_id')
    .where('channel_members.channel_id', channel.id)
    .where('channel_members.invited', false)
    .whereNot('users.status', 'offline')   // offline → nič mu neposielaj
    .select('channel_members.user_id')

  // posli upozornenie tym co su niesu offline
  for (const member of members) {
    Ws.io.to(`user:${member.user_id}`).emit('message:new', message)
  }

  return message
}

// nacitaj spravy kanalu
export async function listMessages(user: User, channelId: number, before?: number) {
    await requireMember(user, channelId) // som clen?

    const query = Message.query()
      .where('channel_id', channelId)
      .preload('author', (q) => q.select('id', 'nickname', 'status'))
      .orderBy('id', 'desc')   // od najnovsej
      .limit(30)               // len 30 kusov

    // ak frontend poslal ?before=120, ber len starsie
    if (before) query.where('id', '<', before)

    const messages = await query
    return messages.reverse()  // otoc, aby boli od najstarsej
}