import { verifyAccessToken } from '../middleware/authToken.js'

export function authenticateSocket(socket, next) {
  const token = socket.handshake.auth?.token
  const user = typeof token === 'string' ? verifyAccessToken(token) : null
  if (!user) {
    next(new Error('Autentikasi realtime gagal.'))
    return
  }

  socket.data.user = user
  next()
}
