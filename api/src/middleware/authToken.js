import jwt from 'jsonwebtoken'
import { getJwtSecret } from '../config/env.js'

export function createAccessToken({ id, role, smartboardId }) {
  const payload = smartboardId !== undefined && smartboardId !== null
    ? { role, smartboardId: String(smartboardId) }
    : { role }
  return jwt.sign(payload, getJwtSecret(), {
    subject: String(id),
    algorithm: 'HS256',
    expiresIn: '12h',
  })
}

export function verifyAccessToken(token) {
  const secret = getJwtSecret()
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
    if (
      typeof payload !== 'object'
      || typeof payload.sub !== 'string'
      || !['Guru', 'Murid'].includes(payload.role)
    ) {
      return null
    }

    const user = { id: payload.sub, role: payload.role }
    if (payload.smartboardId !== undefined && payload.smartboardId !== null) {
      user.smartboardId = String(payload.smartboardId)
    }
    return user
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null
    throw error
  }
}

export function getBearerToken(header = '') {
  const match = header.match(/^Bearer ([^\s]+)$/i)
  return match?.[1] || null
}
