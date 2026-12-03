import User from '#models/user'
import Ws from '#services/ws'

// zmena stavu
export async function setStatus(user: User, status: 'online' | 'dnd' | 'offline') {
  user.status = status
  await user.save()
  // daj vediet vsetkym, ze user zmenil status
  Ws.io.emit('user:status', { userId: user.id, status })
  return { status }
}

// vsetci useri (bez emailu, hesla)
export async function listUsers() {
  return User.query().select('id', 'nickname', 'status')
}