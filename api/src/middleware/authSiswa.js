import { getBearerToken, verifyAccessToken } from './authToken.js'

export function authSiswa(req, res, next) {
  const token = getBearerToken(req.get('authorization'))
  if (!token) {
    return res.status(401).json({ data: null, pesan: 'Token siswa wajib disertakan.' })
  }

  try {
    const user = verifyAccessToken(token)
    if (!user || user.role !== 'Murid') {
      return res.status(401).json({ data: null, pesan: 'Token siswa tidak valid.' })
    }
    req.siswa = { id: user.id }
    return next()
  } catch (error) {
    return next(error)
  }
}
