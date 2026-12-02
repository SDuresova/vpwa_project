import { io } from 'socket.io-client'

// z príkazového riadku: token a id kanála
const [token, channelId] = process.argv.slice(2)

// pripoj sa na backend ako tento user
const socket = io('http://localhost:3333', { auth: { token } })

socket.on('connect', async () => {
  const text = 'ahoj ako sa mas'

  // pise text
  for (let i = 1; i <= text.length; i++) {
    socket.emit('typing', { channelId: Number(channelId), text: text.slice(0, i) })
    await new Promise((r) => setTimeout(r, 200))   // timeout
  }

  // prestal písať → prázdny text
  socket.emit('typing', { channelId: Number(channelId), text: '' })
  socket.disconnect()   // odpoj sa
})