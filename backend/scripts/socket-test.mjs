import { io } from 'socket.io-client'

// pripoj sa s tokenom z príkazového riadku
const socket = io('http://localhost:3333', { auth: { token: process.argv[2] } })

socket.on('connect', () => console.log('pripojené'))
socket.on('connect_error', (e) => console.log('chyba:', e.message))
socket.onAny((event, data) => console.log('udalosť:', event, data))