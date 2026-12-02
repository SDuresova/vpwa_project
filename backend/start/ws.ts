import app from '@adonisjs/core/services/app'
import { Secret } from '@adonisjs/core/helpers'
import db from '@adonisjs/lucid/services/db'   // NOVÉ
import Ws from '#services/ws'
import User from '#models/user'

// spusti sa, keď je Adonis pripravený
app.ready(() => {
  Ws.boot()

  // PRED pripojením: over token
  Ws.io.use(async (socket, next) => {
    const token = socket.handshake.auth.token                // frontend pošle { token }
    const accessToken = token ? await User.accessTokens.verify(new Secret(token)) : null
    if (!accessToken) return next(new Error('Neplatný token'))  // zlý token → odmietni
    socket.data.userId = Number(accessToken.tokenableId)    // zapamätaj si, kto to je

    // NOVÉ: zapamätaj si aj nick (na "is typing")
    const user = await User.findOrFail(socket.data.userId)
    socket.data.nickname = user.nickname

    next()
  })

  // PO pripojení: daj usera do jeho miestnosti "user:4"
  Ws.io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`)
    console.log(`Socket: pripojil sa user ${socket.data.userId}`)

    // user pise
    socket.on('typing', async ({ channelId, text }) => {
      // len člen kanála smie posielať typing
      const member = await db
        .from('channel_members')
        .where({ channel_id: channelId, user_id: socket.data.userId, invited: false })
        .first()
      if (!member) return

      // ostatní členovia (nie ja)
      const others = await db
        .from('channel_members')
        .where({ channel_id: channelId, invited: false })
        .whereNot('user_id', socket.data.userId)
        .select('user_id')

      for (const other of others) {
        Ws.io.to(`user:${other.user_id}`).emit('typing', {
          channelId,
          userId: socket.data.userId,
          nickname: socket.data.nickname,
          text,   // rozpísaný text, prázdny = prestal písať
        })
      }
    })
  })
})