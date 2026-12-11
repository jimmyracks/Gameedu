import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { after, before, test } from 'node:test'
import { createApp, createCorsOptions } from '../src/app.js'
import { getDatabaseConfig } from '../src/config/env.js'

const server = createServer(createApp())
let baseUrl

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

test('health endpoint uses the shared success envelope', async () => {
  const response = await fetch(`${baseUrl}/api/health`)

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    data: { status: 'ok' },
    pesan: 'API GameEdu aktif.',
  })
})

test('unknown endpoint uses the shared error envelope', async () => {
  const response = await fetch(`${baseUrl}/api/not-found`)

  assert.equal(response.status, 404)
  assert.deepEqual(await response.json(), {
    data: null,
    pesan: 'Endpoint GET /api/not-found tidak ditemukan.',
  })
})

test('malformed JSON uses the shared error envelope', async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{',
  })

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), {
    data: null,
    pesan: 'Format JSON tidak valid.',
  })
})

test('database config accepts an empty password for local MySQL', () => {
  const values = {
    DB_HOST: '127.0.0.1',
    DB_PORT: '3306',
    DB_USER: 'root',
    DB_PASSWORD: '',
    DB_NAME: 'gameedu',
  }
  const previous = Object.fromEntries(
    Object.keys(values).map((key) => [key, process.env[key]]),
  )

  try {
    Object.assign(process.env, values)
    assert.equal(getDatabaseConfig().password, '')
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})

test('CORS accepts configured LAN origins and requests without an Origin header', async () => {
  const previousOrigins = process.env.WEB_ORIGINS
  process.env.WEB_ORIGINS = 'http://localhost:5173,http://192.168.1.10:5173'

  try {
    const { origin } = createCorsOptions()
    const checkOrigin = (value) => new Promise((resolve, reject) => {
      origin(value, (error, allowed) => error ? reject(error) : resolve(allowed))
    })

    assert.equal(await checkOrigin('http://192.168.1.10:5173'), true)
    assert.equal(await checkOrigin(undefined), true)
    await assert.rejects(checkOrigin('http://untrusted.example'), /Origin tidak diizinkan/)
  } finally {
    if (previousOrigins === undefined) {
      delete process.env.WEB_ORIGINS
    } else {
      process.env.WEB_ORIGINS = previousOrigins
    }
  }
})

test('env config supports DB_PASS and CORS_ORIGIN=* aliases', async () => {
  const keys = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_PASS', 'DB_NAME', 'WEB_ORIGINS', 'CORS_ORIGIN']
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]))

  try {
    delete process.env.DB_PASSWORD
    delete process.env.WEB_ORIGINS
    Object.assign(process.env, {
      DB_HOST: '127.0.0.1',
      DB_USER: 'root',
      DB_PASS: '',
      DB_NAME: 'dolan',
      CORS_ORIGIN: '*',
    })
    assert.equal(getDatabaseConfig().password, '')
    assert.equal(getDatabaseConfig().database, 'dolan')

    const { origin } = createCorsOptions()
    const allowed = await new Promise((resolve, reject) => {
      origin('http://192.168.1.55:5173', (error, result) => error ? reject(error) : resolve(result))
    })
    assert.equal(allowed, true)
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})
