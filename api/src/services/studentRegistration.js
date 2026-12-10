import { getDb } from '../config/db.js'
import { createAccessToken } from '../middleware/authToken.js'
import { requireText } from '../routes/response.js'

export async function registerStudentAccount(body = {}) {
  const nama = body.nama ?? body.name
  const kodeKelas = body.kodeKelas ?? body.classCode
  const nis = body.nis
  const tim = body.tim || 'A'

  const fieldError = requireText(nama, 'Nama siswa')
    || requireText(kodeKelas, 'Kode kelas')
    || requireText(nis, 'NIS')
  if (fieldError) return { status: 400, data: null, pesan: fieldError }
  if (nama.trim().length > 120) return { status: 400, data: null, pesan: 'Nama siswa maksimal 120 karakter.' }
  if (nis.trim().length > 32) return { status: 400, data: null, pesan: 'NIS maksimal 32 karakter.' }
  if (!['A', 'B', 'C', 'D'].includes(tim)) {
    return { status: 400, data: null, pesan: 'Tim harus A, B, C, atau D.' }
  }

  const [classes] = await getDb().execute(
    'SELECT id, nama FROM kelas WHERE kode_gabung = ? LIMIT 1',
    [kodeKelas.trim().toUpperCase()],
  )
  const kelas = classes[0]
  if (!kelas) return { status: 404, data: null, pesan: 'Kode kelas tidak ditemukan.' }

  const [existing] = await getDb().execute(
    'SELECT id FROM siswa WHERE kelas_id = ? AND nis = ? LIMIT 1',
    [kelas.id, nis.trim()],
  )
  if (existing.length) return { status: 409, data: null, pesan: 'NIS sudah terdaftar di kelas ini.' }

  const [result] = await getDb().execute(
    'INSERT INTO siswa (kelas_id, nama, nis, tim_default, login_terakhir) VALUES (?, ?, ?, ?, NOW())',
    [kelas.id, nama.trim(), nis.trim(), tim],
  )
  const token = createAccessToken({ id: result.insertId, role: 'Murid' })
  return {
    status: 201,
    pesan: 'Pendaftaran berhasil',
    data: {
      token,
      siswa: {
        id: result.insertId,
        nama: nama.trim(),
        kelas: kelas.nama,
        tim,
      },
    },
  }
}
