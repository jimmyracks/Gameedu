import 'dotenv/config'

export function getPort() {
  const port = Number(process.env.PORT || 3000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT harus berupa angka antara 1 sampai 65535.')
  }
  return port
}

export function getAllowedOrigins() {
  const raw = process.env.WEB_ORIGINS ?? process.env.CORS_ORIGIN ?? 'http://localhost:5173'
  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
  return origins.length ? origins : ['http://localhost:5173']
}

export function getDatabaseConfig() {
  const password = process.env.DB_PASSWORD ?? process.env.DB_PASS
  const required = ['DB_HOST', 'DB_USER', 'DB_NAME']
  const missing = required.filter((key) => !process.env[key]?.trim())
  if (password === undefined) missing.push('DB_PASSWORD')
  if (missing.length) {
    throw new Error(`Konfigurasi database belum lengkap: ${missing.join(', ')}.`)
  }

  const port = Number(process.env.DB_PORT || 3306)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT harus berupa angka antara 1 sampai 65535.')
  }

  return {
    host: process.env.DB_HOST,
    port,
    user: process.env.DB_USER,
    password,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  }
}

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET wajib diisi dengan minimal 32 karakter.')
  }
  return secret
}
