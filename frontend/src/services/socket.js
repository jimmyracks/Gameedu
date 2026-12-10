import { io } from 'socket.io-client'
import { getApiBaseUrl, getAuthToken, isPreviewMode } from './api.js'

let socket

export function connectRealtime() {
  const token = getAuthToken()
  if (isPreviewMode() || !token) return null

  if (!socket) {
    socket = io(getApiBaseUrl(), {
      autoConnect: false,
      auth: { token },
      reconnection: true,
    })
  } else {
    socket.auth = { token }
  }

  if (!socket.connected) socket.connect()
  return socket
}

export function emitRealtime(event, payload = {}) {
  if (!socket?.connected) {
    return Promise.reject(new Error('Koneksi realtime belum siap. Coba lagi sebentar.'))
  }

  return new Promise((resolve, reject) => {
    socket.timeout(10000).emit(event, payload, (timeoutError, response) => {
      if (timeoutError) {
        reject(new Error('Server tidak merespons. Periksa koneksi lalu coba lagi.'))
        return
      }
      if (!response || response.status >= 400) {
        reject(new Error(response?.pesan || 'Permintaan realtime gagal.'))
        return
      }
      resolve(response.data)
    })
  })
}

export function disconnectRealtime() {
  socket?.disconnect()
  socket = undefined
}
