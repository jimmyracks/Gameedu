import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import jwt from 'jsonwebtoken'
import { test } from 'node:test'
import { createApp } from '../src/app.js'
import { authGuru } from '../src/middleware/authGuru.js'
import { authSiswa } from '../src/middleware/authSiswa.js'
import { createAccessToken, verifyAccessToken } from '../src/middleware/authToken.js'
import { authenticateSocket } from '../src/realtime/auth.js'

const secret = 'test-secret-that-is-long-enough-for-jwt'
process.env.JWT_SECRET = secret

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

function createRequest(role, id) {
  const token = jwt.sign({ role }, secret, { subject: id, algorithm: 'HS256' })
  return { get: () => `Bearer ${token}` }
}

test('teacher middleware accepts a teacher token and exposes req.guru', () => {
  const req = createRequest('Guru', 'guru-1')
  const res = createResponse()
  let nextCalled = false

  authGuru(req, res, () => { nextCalled = true })

  assert.equal(nextCalled, true)
  assert.deepEqual(req.guru, { id: 'guru-1' })
})

test('teacher middleware rejects student tokens', () => {
  const req = createRequest('Murid', 'student-1')
  const res = createResponse()

  authGuru(req, res, () => assert.fail('next should not be called'))

  assert.equal(res.statusCode, 401)
  assert.deepEqual(res.body, { data: null, pesan: 'Token guru tidak valid.' })
})

test('student middleware accepts a student token and exposes req.siswa', () => {
  const req = createRequest('Murid', 'student-1')
  const res = createResponse()
  let nextCalled = false

  authSiswa(req, res, () => { nextCalled = true })

  assert.equal(nextCalled, true)
  assert.deepEqual(req.siswa, { id: 'student-1' })
})

test('role middleware rejects a missing bearer token', () => {
  const req = { get: () => undefined }
  const res = createResponse()

  authSiswa(req, res, () => assert.fail('next should not be called'))

  assert.equal(res.statusCode, 401)
  assert.deepEqual(res.body, { data: null, pesan: 'Token siswa wajib disertakan.' })
})

test('Socket.IO handshake stores the authenticated principal', () => {
  const token = jwt.sign({ role: 'Murid' }, secret, { subject: 'student-2', algorithm: 'HS256' })
  const socket = { handshake: { auth: { token } }, data: {} }
  let connectionError

  authenticateSocket(socket, (error) => { connectionError = error })

  assert.equal(connectionError, undefined)
  assert.deepEqual(socket.data.user, { id: 'student-2', role: 'Murid' })
})

test('Socket.IO handshake rejects a missing token', () => {
  const socket = { handshake: { auth: {} }, data: {} }
  let connectionError

  authenticateSocket(socket, (error) => { connectionError = error })

  assert.equal(connectionError.message, 'Autentikasi realtime gagal.')
  assert.equal(socket.data.user, undefined)
})

test('access token supports optional smartboardId for redeemed smartboards', () => {
  const token = createAccessToken({ id: 7, role: 'Guru', smartboardId: 19 })
  assert.deepEqual(verifyAccessToken(token), {
    id: '7',
    role: 'Guru',
    smartboardId: '19',
  })
})

test('register and pairing redeem endpoints validate payloads before DB access', async () => {
  const server = createServer(createApp())
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  try {
    const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Guru Baru', email: 'bukan-email', password: '123' }),
    })
    assert.equal(registerRes.status, 400)
    assert.equal((await registerRes.json()).pesan, 'Format email tidak valid.')

    const studentRes = await fetch(`${baseUrl}/api/mobile/daftar`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nama: 'Rara', kodeKelas: 'ABC', nis: '101', tim: 'Z' }),
    })
    assert.equal(studentRes.status, 400)
    assert.equal((await studentRes.json()).pesan, 'Tim harus A, B, C, atau D.')

    const redeemRes = await fetch(`${baseUrl}/api/auth/pairing/redeem`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kodePairing: '12AB' }),
    })
    assert.equal(redeemRes.status, 400)
    assert.equal((await redeemRes.json()).pesan, 'Kode pairing harus terdiri dari 6 angka.')
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    })
  }
})
