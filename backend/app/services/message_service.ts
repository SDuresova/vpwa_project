import { DateTime } from 'luxon'
import Message from '#models/message'
import type User from '#models/user'
import { requireMember, deleteExpiredChannels } from '#services/channel_service'
import db from '@adonisjs/lucid/services/db'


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

  return message
}

// nacitaj spravy kanalu
export async function listMessages(user: User, channelId: number) {
  await requireMember(user, channelId)
  return Message.query()
    .where('channel_id', channelId)
    .preload('author', (query) => query.select('id', 'nickname', 'status'))   // pri autorovi pošli len tieto stĺpce    
    .orderBy('id', 'asc') // nacitavame od najstarsej
}