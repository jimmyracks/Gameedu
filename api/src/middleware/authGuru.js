import { getBearerToken, verifyAccessToken } from './authToken.js'

export function authGuru(req, res, next) {
  const token = getBearerToken(req.get('authorization'))
  if (!token) {
    return res.status(401).json({ data: null, pesan: 'Token guru wajib disertakan.' })
  }

  try {
    const user = verifyAccessToken(token)
    if (!user || user.role !== 'Guru') {
      return res.status(401).json({ data: null, pesan: 'Token guru tidak valid.' })
    }
    req.guru = { id: user.id }
    return next()
  } catch (error) {
    return next(error)
  }
}
