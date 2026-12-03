import { io, type Socket } from 'socket.io-client'
import { loadChannels, addMessage } from '../states/chat'

let socket: Socket | null = null   // jedno spojenie pre celu appku

// pripoj sa 
export function connectSocket() {
  const token = sessionStorage.getItem('vpwa-token')
  if (!token || socket) return socket   // bez tokenu nie;

  socket = io(import.meta.env.API_URL || 'http://localhost:3333', {
    auth: { token },   // rovnako ako v socket-test.mjs
  })

  socket.on('connect', () => console.log('socket pripojeny'))
  socket.on('connect_error', (e) => console.log('socket chyba:', e.message))
  // zmenil sa zoznam kanalov => stiahni znova
  socket.on('channels:changed', () => loadChannels())
  socket.on('message:new', (message) => addMessage(message))

  return socket
}

// odpoj sa (pri logoute)
export function disconnectSocket() {
  socket?.disconnect()
  socket = null
}

// daj mi aktuálny socket na pocuvanie
export function getSocket() {
  return socket
}