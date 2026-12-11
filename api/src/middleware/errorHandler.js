export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

export function notFoundHandler(req, res, next) {
  next(new HttpError(404, `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`))
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)

  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
    ? error.status
    : error.type === 'entity.parse.failed' ? 400 : 500
  const message = status === 500
    ? 'Terjadi kesalahan pada server.'
    : error.type === 'entity.parse.failed'
      ? 'Format JSON tidak valid.'
      : error.message

  if (status === 500) console.error(error)
  return res.status(status).json({ data: null, pesan: message })
}
