import { Server } from 'socket.io'
import { createCorsOptions } from '../app.js'
import { authenticateSocket } from './auth.js'
import { registerRealtimeHandlers } from './handlers.js'

export function createRealtimeServer(httpServer) {
  const io = new Server(httpServer, {
    cors: createCorsOptions(),
  })

  io.use(authenticateSocket)
  registerRealtimeHandlers(io)

  return io
}
