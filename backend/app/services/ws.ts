import { Server } from 'socket.io'
import server from '@adonisjs/core/services/server'

// jeden spoločný socket server pre celú appku
class Ws {
  io!: Server
  private booted = false

  boot() {
    if (this.booted) return   // spustiť len raz
    this.booted = true
    // socket.io beží na tom istom porte ako Adonis (3333)
    this.io = new Server(server.getNodeServer(), {
      cors: { origin: '*' },   // povolí pripojenie z frontendu
    })
  }
}

export default new Ws()