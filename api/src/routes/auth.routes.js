import { randomInt } from 'node:crypto'
import { Router } from 'express'
import { getDb } from '../config/db.js'
import { authGuru } from '../middleware/authGuru.js'
import { authUser } from '../middleware/authUser.js'
import { createAccessToken } from '../middleware/authToken.js'
import { hashPassword, verifyPassword } from '../security/password.js'
import { registerStudentAccount } from '../services/studentRegistration.js'
import { invalid, parseId, requireText, sendData } from './response.js'

const router = Router()
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function buildTeacherUser(guru, smartboard = null) {
  const user = {
    id: guru.id,
    name: guru.nama,
    email: guru.email,
    role: 'Guru',
    subject: guru.mapel,
    school: guru.sekolah,
  }
  if (smartboard) {
    user.smartboardId = smartboard.id
    user.smartboardName = smartboard.nama
  }
  return user
}

router.post('/register', async (req, res) => {
  const body = req.body || {}
  const role = body.role || 'Guru'
  if (!['Guru', 'Murid'].includes(role)) {
    return invalid(res, 'Peran harus Guru atau Murid.')
  }

  if (role === 'Murid') {
    const result = await registerStudentAccount(body)
    if (result.status !== 201) return sendData(res, result.data, result.pesan, result.status)
    return sendData(res, {
      token: result.data.token,
      accessToken: result.data.token,
      user: {
        id: result.data.siswa.id,
        name: result.data.siswa.nama,
        role: 'Murid',
        className: result.data.siswa.kelas,
        team: result.data.siswa.tim,
      },
    }, 'Akun murid dibuat', 201)
  }

  const nama = body.nama ?? body.name
  const nameError = requireText(nama, 'Nama lengkap')
  if (nameError) return invalid(res, nameError)
  if (nama.trim().length > 120) return invalid(res, 'Nama lengkap maksimal 120 karakter.')

  const emailError = requireText(body.email, 'Email')
  const passwordError = requireText(body.password, 'Kata sandi')
  if (emailError || passwordError) return invalid(res, emailError || passwordError)

  const email = body.email.trim().toLowerCase()
  if (email.length > 255 || !emailPattern.test(email)) {
    return invalid(res, 'Format email tidak valid.')
  }
  if (body.password.length < 8) {
    return invalid(res, 'Kata sandi minimal 8 karakter.')
  }

  const sekolah = typeof (body.sekolah ?? body.school) === 'string'
    ? (body.sekolah ?? body.school).trim() || null
    : null
  const mapel = typeof (body.mapel ?? body.subject) === 'string'
    ? (body.mapel ?? body.subject).trim() || null
    : null
  if (sekolah && sekolah.length > 180) return invalid(res, 'Nama sekolah maksimal 180 karakter.')
  if (mapel && mapel.length > 120) return invalid(res, 'Mata pelajaran maksimal 120 karakter.')

  const [existing] = await getDb().execute(
    'SELECT id FROM guru WHERE email = ? LIMIT 1',
    [email],
  )
  if (existing.length) return sendData(res, null, 'Email sudah terdaftar.', 409)

  const passwordHash = await hashPassword(body.password)
  const [result] = await getDb().execute(
    'INSERT INTO guru (nama, email, password_hash, mapel, sekolah) VALUES (?, ?, ?, ?, ?)',
    [nama.trim(), email, passwordHash, mapel, sekolah],
  )
  const guru = {
    id: result.insertId,
    nama: nama.trim(),
    email,
    mapel,
    sekolah,
  }
  return sendData(res, {
    accessToken: createAccessToken({ id: guru.id, role: 'Guru' }),
    user: buildTeacherUser(guru),
  }, 'Akun guru dibuat', 201)
})

router.post('/login', async (req, res) => {
  const emailError = requireText(req.body?.email, 'Email')
  const passwordError = requireText(req.body?.password, 'Kata sandi')
  if (emailError || passwordError) return invalid(res, emailError || passwordError)

  const [rows] = await getDb().execute(
    'SELECT id, nama, email, password_hash, mapel, sekolah FROM guru WHERE email = ? LIMIT 1',
    [req.body.email.trim().toLowerCase()],
  )
  const guru = rows[0]
  if (!guru || !(await verifyPassword(req.body.password, guru.password_hash))) {
    return sendData(res, null, 'Email atau kata sandi tidak valid.', 401)
  }

  return sendData(res, {
    accessToken: createAccessToken({ id: guru.id, role: 'Guru' }),
    user: buildTeacherUser(guru),
  }, 'Berhasil masuk')
})

router.get('/me', authUser, async (req, res) => {
  if (req.authUser.role === 'Murid') {
    const [rows] = await getDb().execute(
      `SELECT s.id, s.nama, s.tim_default, k.nama AS kelas
       FROM siswa s JOIN kelas k ON k.id = s.kelas_id
       WHERE s.id = ? LIMIT 1`,
      [req.authUser.id],
    )
    const siswa = rows[0]
    if (!siswa) return sendData(res, null, 'Akun murid tidak ditemukan.', 404)
    return sendData(res, {
      user: {
        id: siswa.id,
        name: siswa.nama,
        role: 'Murid',
        className: siswa.kelas,
        team: siswa.tim_default,
      },
    })
  }

  const [rows] = await getDb().execute(
    'SELECT id, nama, email, mapel, sekolah FROM guru WHERE id = ? LIMIT 1',
    [req.authUser.id],
  )
  const guru = rows[0]
  if (!guru) return sendData(res, null, 'Akun guru tidak ditemukan.', 404)

  let smartboard = null
  if (req.authUser.smartboardId) {
    const [boards] = await getDb().execute(
      'SELECT id, nama FROM smartboard WHERE id = ? AND guru_id = ? LIMIT 1',
      [req.authUser.smartboardId, guru.id],
    )
    if (!boards[0]) return sendData(res, null, 'Pairing smartboard sudah dilepas.', 401)
    smartboard = boards[0]
  }

  return sendData(res, {
    user: buildTeacherUser(guru, smartboard),
  })
})

router.post('/logout', authUser, (req, res) => sendData(res, { loggedOut: true }, 'Berhasil keluar'))

router.get('/pairing', authGuru, async (req, res) => {
  const [rows] = await getDb().execute(
    'SELECT id, nama, kode_pairing, terakhir_aktif FROM smartboard WHERE guru_id = ? ORDER BY id DESC',
    [req.guru.id],
  )
  return sendData(res, {
    smartboards: rows.map((row) => ({
      id: row.id,
      nama: row.nama,
      kodePairing: row.kode_pairing,
      terakhirAktif: row.terakhir_aktif,
    })),
  })
})

router.post('/pairing', authGuru, async (req, res) => {
  const name = typeof req.body?.nama === 'string' ? req.body.nama.trim() : 'Smartboard'
  if (name.length > 120) return invalid(res, 'Nama smartboard maksimal 120 karakter.')

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = String(randomInt(100000, 1000000))
    const [existing] = await getDb().execute(
      'SELECT id FROM smartboard WHERE kode_pairing = ? LIMIT 1',
      [code],
    )
    if (existing.length) continue

    const [result] = await getDb().execute(
      'INSERT INTO smartboard (guru_id, nama, kode_pairing) VALUES (?, ?, ?)',
      [req.guru.id, name || 'Smartboard', code],
    )
    return sendData(res, { id: result.insertId, kodePairing: code }, 'Kode pairing dibuat', 201)
  }

  return sendData(res, null, 'Gagal membuat kode pairing. Coba lagi.', 503)
})

router.post('/pairing/redeem', async (req, res) => {
  const rawCode = req.body?.kodePairing ?? req.body?.kode
  const codeError = requireText(rawCode, 'Kode pairing')
  if (codeError) return invalid(res, codeError)

  const code = rawCode.trim()
  if (!/^\d{6}$/.test(code)) {
    return invalid(res, 'Kode pairing harus terdiri dari 6 angka.')
  }

  const [rows] = await getDb().execute(
    `SELECT sb.id AS smartboard_id, sb.nama AS smartboard_nama,
       g.id, g.nama, g.email, g.mapel, g.sekolah
     FROM smartboard sb
     JOIN guru g ON g.id = sb.guru_id
     WHERE sb.kode_pairing = ? LIMIT 1`,
    [code],
  )
  const record = rows[0]
  if (!record) return sendData(res, null, 'Kode pairing smartboard tidak ditemukan.', 404)

  await getDb().execute('UPDATE smartboard SET terakhir_aktif = NOW() WHERE id = ?', [record.smartboard_id])
  const smartboard = { id: record.smartboard_id, nama: record.smartboard_nama }
  return sendData(res, {
    accessToken: createAccessToken({ id: record.id, role: 'Guru', smartboardId: smartboard.id }),
    smartboard: {
      id: smartboard.id,
      nama: smartboard.nama,
    },
    user: buildTeacherUser(record, smartboard),
  }, 'Smartboard terhubung')
})

router.delete('/pairing/:id', authGuru, async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID smartboard tidak valid.')

  const [result] = await getDb().execute(
    'DELETE FROM smartboard WHERE id = ? AND guru_id = ?',
    [id, req.guru.id],
  )
  if (!result.affectedRows) return sendData(res, null, 'Smartboard tidak ditemukan.', 404)
  return sendData(res, { id }, 'Smartboard dilepas')
})

export default router
