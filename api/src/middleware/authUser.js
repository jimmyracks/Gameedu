import { getBearerToken, verifyAccessToken } from './authToken.js'

export function authUser(req, res, next) {
  const token = getBearerToken(req.get('authorization'))
  if (!token) {
    return res.status(401).json({ data: null, pesan: 'Token wajib disertakan.' })
  }

  try {
    const user = verifyAccessToken(token)
    if (!user) {
      return res.status(401).json({ data: null, pesan: 'Token tidak valid.' })
    }
    req.authUser = user
    return next()
  } catch (error) {
    return next(error)
  }
}
