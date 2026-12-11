import { randomInt, randomBytes } from 'node:crypto'
import { Router } from 'express'
import { getDb } from '../config/db.js'
import { authGuru } from '../middleware/authGuru.js'
import {
  invalid,
  normalizeChoiceOptions,
  parseId,
  requireText,
  sendData,
} from './response.js'

const router = Router()
const quizStatuses = ['draf', 'siap']
const sessionStatuses = ['draf', 'terjadwal', 'berlangsung', 'selesai']
const templates = ['speed_clash', 'rebut_sawah']
const modes = ['latihan', 'arena']
const questionTypes = ['pilihan_ganda', 'benar_salah', 'isian']
const bloomLevels = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6']
const difficulties = ['mudah', 'sedang', 'sulit']

router.use(['/kuis', '/soal', '/kelas', '/siswa', '/sesi', '/laporan'], authGuru)

async function transaction(work) {
  const connection = await getDb().getConnection()
  try {
    await connection.beginTransaction()
    const result = await work(connection)
    await connection.commit()
    return result
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

async function ownedQuiz(guruId, kuisId, connection = getDb()) {
  const [rows] = await connection.execute(
    'SELECT * FROM kuis WHERE id = ? AND guru_id = ? LIMIT 1',
    [kuisId, guruId],
  )
  return rows[0] || null
}

async function ownedClass(guruId, kelasId, connection = getDb()) {
  const [rows] = await connection.execute(
    'SELECT * FROM kelas WHERE id = ? AND guru_id = ? LIMIT 1',
    [kelasId, guruId],
  )
  return rows[0] || null
}

async function loadQuestions(kuisId, connection = getDb()) {
  const [questions] = await connection.execute(
    'SELECT * FROM soal WHERE kuis_id = ? ORDER BY id',
    [kuisId],
  )
  if (!questions.length) return []

  const placeholders = questions.map(() => '?').join(', ')
  const [options] = await connection.execute(
    `SELECT id, soal_id, huruf, teks, is_kunci FROM opsi WHERE soal_id IN (${placeholders}) ORDER BY soal_id, huruf`,
    questions.map((question) => question.id),
  )
  const optionsByQuestion = new Map()
  for (const option of options) {
    const list = optionsByQuestion.get(option.soal_id) || []
    list.push({
      id: option.id,
      huruf: option.huruf,
      teks: option.teks,
      kunci: Boolean(option.is_kunci),
    })
    optionsByQuestion.set(option.soal_id, list)
  }

  return questions.map((question) => ({
    id: question.id,
    kuisId: question.kuis_id,
    tipe: question.tipe,
    teks: question.teks,
    bloom: question.bloom,
    kesulitan: question.kesulitan,
    durasiDetik: question.durasi_detik,
    pembahasan: question.pembahasan,
    opsi: optionsByQuestion.get(question.id) || [],
  }))
}

function normalizeQuestion(body) {
  const typeAliases = {
    'Pilihan ganda': 'pilihan_ganda',
    'Benar/Salah': 'benar_salah',
    Isian: 'isian',
  }
  const difficultyAliases = { Mudah: 'mudah', Sedang: 'sedang', Sulit: 'sulit' }
  const rawOptions = body.opsi ?? body.options
  const options = Array.isArray(rawOptions)
    ? normalizeChoiceOptions(rawOptions.map((option, index) => ({
        huruf: option.huruf || String.fromCharCode(65 + index),
        teks: option.teks ?? option.text,
        kunci: option.kunci ?? option.isKunci ?? option.isCorrect
          ?? String.fromCharCode(65 + index) === body.correctOption,
      })))
    : normalizeChoiceOptions(rawOptions)

  return {
    kuisId: body.kuisId ?? body.quizId,
    tipe: typeAliases[body.tipe ?? body.questionType] || body.tipe || body.questionType || 'pilihan_ganda',
    teks: body.teks ?? body.prompt,
    bloom: body.bloom ?? body.bloomLevel ?? 'C2',
    kesulitan: difficultyAliases[body.kesulitan ?? body.difficulty]
      || body.kesulitan || body.difficulty || 'sedang',
    durasiDetik: body.durasiDetik ?? body.durationSeconds ?? 30,
    pembahasan: body.pembahasan ?? body.explanation ?? null,
    opsi: options,
  }
}

function validateQuestion(question) {
  if (!Number.isSafeInteger(Number(question.kuisId)) || Number(question.kuisId) < 1) {
    return 'ID kuis tidak valid.'
  }
  if (requireText(question.teks, 'Teks soal')) return requireText(question.teks, 'Teks soal')
  if (!questionTypes.includes(question.tipe)) return 'Tipe soal tidak valid.'
  if (!bloomLevels.includes(question.bloom)) return 'Level Bloom tidak valid.'
  if (!difficulties.includes(question.kesulitan)) return 'Tingkat kesulitan tidak valid.'
  if (!Number.isInteger(Number(question.durasiDetik)) || Number(question.durasiDetik) < 1) {
    return 'Durasi soal harus berupa bilangan positif.'
  }
  if (!question.opsi || question.opsi.length < 1 || question.opsi.length > 4) {
    return 'Soal harus memiliki 1 sampai 4 opsi jawaban.'
  }
  if (question.opsi.filter((option) => option.isKunci).length !== 1) {
    return 'Harus ada tepat satu kunci jawaban.'
  }
  return null
}

function makeClassCode() {
  return randomBytes(5).toString('hex').toUpperCase()
}

function makeRoomCode() {
  return String(randomInt(100000, 1000000))
}

router.get('/kuis', async (req, res) => {
  const [rows] = await getDb().execute(
    `SELECT k.id, k.judul, k.mapel, k.bab, k.kelas_sasaran, k.status,
       COUNT(s.id) AS jumlah_soal
     FROM kuis k LEFT JOIN soal s ON s.kuis_id = k.id
     WHERE k.guru_id = ? GROUP BY k.id ORDER BY k.id DESC`,
    [req.guru.id],
  )
  return sendData(res, {
    kuis: rows.map((row) => ({ ...row, jumlahSoal: Number(row.jumlah_soal), kelasSasaran: row.kelas_sasaran })),
  })
})

router.post('/kuis', async (req, res) => {
  const { judul, mapel, bab, kelasSasaran = null, status = 'draf' } = req.body || {}
  const textError = requireText(judul, 'Judul kuis')
    || requireText(mapel, 'Mata pelajaran')
    || requireText(bab, 'Bab')
  if (textError) return invalid(res, textError)
  if (!quizStatuses.includes(status)) return invalid(res, 'Status kuis tidak valid.')

  const [result] = await getDb().execute(
    'INSERT INTO kuis (guru_id, judul, mapel, bab, kelas_sasaran, status) VALUES (?, ?, ?, ?, ?, ?)',
    [req.guru.id, judul.trim(), mapel.trim(), bab.trim(), kelasSasaran?.trim() || null, status],
  )
  return sendData(res, { id: result.insertId }, 'Kuis dibuat', 201)
})

router.get('/kuis/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID kuis tidak valid.')
  const kuis = await ownedQuiz(req.guru.id, id)
  if (!kuis) return sendData(res, null, 'Kuis tidak ditemukan.', 404)

  return sendData(res, {
    id: kuis.id,
    judul: kuis.judul,
    mapel: kuis.mapel,
    bab: kuis.bab,
    kelasSasaran: kuis.kelas_sasaran,
    status: kuis.status,
    soal: await loadQuestions(id),
  })
})

router.put('/kuis/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID kuis tidak valid.')
  const current = await ownedQuiz(req.guru.id, id)
  if (!current) return sendData(res, null, 'Kuis tidak ditemukan.', 404)

  const body = req.body || {}
  const values = {
    judul: body.judul ?? current.judul,
    mapel: body.mapel ?? current.mapel,
    bab: body.bab ?? current.bab,
    kelas_sasaran: body.kelasSasaran ?? current.kelas_sasaran,
    status: body.status ?? current.status,
  }
  const textError = requireText(values.judul, 'Judul kuis')
    || requireText(values.mapel, 'Mata pelajaran')
    || requireText(values.bab, 'Bab')
  if (textError) return invalid(res, textError)
  if (!quizStatuses.includes(values.status)) return invalid(res, 'Status kuis tidak valid.')

  await getDb().execute(
    'UPDATE kuis SET judul = ?, mapel = ?, bab = ?, kelas_sasaran = ?, status = ? WHERE id = ? AND guru_id = ?',
    [values.judul.trim(), values.mapel.trim(), values.bab.trim(), values.kelas_sasaran?.trim() || null,
      values.status, id, req.guru.id],
  )
  return sendData(res, { id }, 'Kuis diperbarui')
})

router.delete('/kuis/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID kuis tidak valid.')
  const [result] = await getDb().execute(
    'DELETE FROM kuis WHERE id = ? AND guru_id = ?',
    [id, req.guru.id],
  )
  if (!result.affectedRows) return sendData(res, null, 'Kuis tidak ditemukan.', 404)
  return sendData(res, { id }, 'Kuis dihapus')
})

router.post('/soal', async (req, res) => {
  const question = normalizeQuestion(req.body || {})
  const validationError = validateQuestion(question)
  if (validationError) return invalid(res, validationError)
  const kuisId = Number(question.kuisId)

  const result = await transaction(async (connection) => {
    if (!(await ownedQuiz(req.guru.id, kuisId, connection))) return null
    const [inserted] = await connection.execute(
      `INSERT INTO soal (kuis_id, tipe, teks, bloom, kesulitan, durasi_detik, pembahasan)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [kuisId, question.tipe, question.teks.trim(), question.bloom, question.kesulitan,
        Number(question.durasiDetik), question.pembahasan],
    )
    for (const option of question.opsi) {
      await connection.execute(
        'INSERT INTO opsi (soal_id, huruf, teks, is_kunci) VALUES (?, ?, ?, ?)',
        [inserted.insertId, option.huruf, option.teks, option.isKunci],
      )
    }
    return inserted.insertId
  })
  if (!result) return sendData(res, null, 'Kuis tidak ditemukan.', 404)
  return sendData(res, { id: result }, 'Soal tersimpan', 201)
})

router.put('/soal/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID soal tidak valid.')
  const [rows] = await getDb().execute(
    `SELECT s.*, k.guru_id FROM soal s JOIN kuis k ON k.id = s.kuis_id
     WHERE s.id = ? AND k.guru_id = ? LIMIT 1`,
    [id, req.guru.id],
  )
  if (!rows[0]) return sendData(res, null, 'Soal tidak ditemukan.', 404)

  const current = rows[0]
  const body = req.body || {}
  const question = normalizeQuestion({
    ...current,
    ...body,
    kuisId: current.kuis_id,
    tipe: body.tipe ?? current.tipe,
    teks: body.teks ?? body.prompt ?? current.teks,
    bloom: body.bloom ?? body.bloomLevel ?? current.bloom,
    kesulitan: body.kesulitan ?? current.kesulitan,
    durasiDetik: body.durasiDetik ?? current.durasi_detik,
    pembahasan: body.pembahasan ?? current.pembahasan,
  })
  if (body.opsi === undefined && body.options === undefined) {
    question.opsi = await loadQuestions(current.kuis_id).then((list) => list.find((item) => item.id === id)?.opsi || [])
  }
  const validationError = validateQuestion(question)
  if (validationError) return invalid(res, validationError)

  await transaction(async (connection) => {
    await connection.execute(
      `UPDATE soal SET tipe = ?, teks = ?, bloom = ?, kesulitan = ?, durasi_detik = ?, pembahasan = ?
       WHERE id = ?`,
      [question.tipe, question.teks.trim(), question.bloom, question.kesulitan,
        Number(question.durasiDetik), question.pembahasan, id],
    )
    await connection.execute('DELETE FROM opsi WHERE soal_id = ?', [id])
    for (const option of question.opsi) {
      await connection.execute(
        'INSERT INTO opsi (soal_id, huruf, teks, is_kunci) VALUES (?, ?, ?, ?)',
        [id, option.huruf, option.teks, option.isKunci],
      )
    }
  })
  return sendData(res, { id }, 'Soal diperbarui')
})

router.delete('/soal/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID soal tidak valid.')
  const [result] = await getDb().execute(
    `DELETE s FROM soal s JOIN kuis k ON k.id = s.kuis_id
     WHERE s.id = ? AND k.guru_id = ?`,
    [id, req.guru.id],
  )
  if (!result.affectedRows) return sendData(res, null, 'Soal tidak ditemukan.', 404)
  return sendData(res, { id }, 'Soal dihapus')
})

router.get('/kelas', async (req, res) => {
  const [rows] = await getDb().execute(
    `SELECT k.id, k.nama, k.tahun_ajaran, k.kode_gabung, COUNT(s.id) AS jumlah_siswa
     FROM kelas k LEFT JOIN siswa s ON s.kelas_id = k.id
     WHERE k.guru_id = ? GROUP BY k.id ORDER BY k.id DESC`,
    [req.guru.id],
  )
  return sendData(res, {
    kelas: rows.map((row) => ({
      id: row.id,
      nama: row.nama,
      tahunAjaran: row.tahun_ajaran,
      kodeGabung: row.kode_gabung,
      jumlahSiswa: Number(row.jumlah_siswa),
    })),
  })
})

router.post('/kelas', async (req, res) => {
  const { nama, tahunAjaran } = req.body || {}
  const textError = requireText(nama, 'Nama kelas') || requireText(tahunAjaran, 'Tahun ajaran')
  if (textError) return invalid(res, textError)

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = makeClassCode()
    const [existing] = await getDb().execute('SELECT id FROM kelas WHERE kode_gabung = ? LIMIT 1', [code])
    if (existing.length) continue
    const [result] = await getDb().execute(
      'INSERT INTO kelas (guru_id, nama, tahun_ajaran, kode_gabung) VALUES (?, ?, ?, ?)',
      [req.guru.id, nama.trim(), tahunAjaran.trim(), code],
    )
    return sendData(res, { id: result.insertId, kodeGabung: code }, 'Kelas dibuat', 201)
  }
  return sendData(res, null, 'Gagal membuat kode kelas. Coba lagi.', 503)
})

router.put('/kelas/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID kelas tidak valid.')
  const current = await ownedClass(req.guru.id, id)
  if (!current) return sendData(res, null, 'Kelas tidak ditemukan.', 404)
  const nama = req.body?.nama ?? current.nama
  const tahunAjaran = req.body?.tahunAjaran ?? current.tahun_ajaran
  const textError = requireText(nama, 'Nama kelas') || requireText(tahunAjaran, 'Tahun ajaran')
  if (textError) return invalid(res, textError)

  await getDb().execute(
    'UPDATE kelas SET nama = ?, tahun_ajaran = ? WHERE id = ? AND guru_id = ?',
    [nama.trim(), tahunAjaran.trim(), id, req.guru.id],
  )
  return sendData(res, { id }, 'Kelas diperbarui')
})

router.delete('/kelas/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID kelas tidak valid.')
  const [result] = await getDb().execute(
    'DELETE FROM kelas WHERE id = ? AND guru_id = ?',
    [id, req.guru.id],
  )
  if (!result.affectedRows) return sendData(res, null, 'Kelas tidak ditemukan.', 404)
  return sendData(res, { id }, 'Kelas dihapus')
})

router.get('/kelas/:id/siswa', async (req, res) => {
  const kelasId = parseId(req.params.id)
  if (!kelasId) return invalid(res, 'ID kelas tidak valid.')
  if (!(await ownedClass(req.guru.id, kelasId))) return sendData(res, null, 'Kelas tidak ditemukan.', 404)
  const [rows] = await getDb().execute(
    'SELECT id, nama, nis, tim_default, login_terakhir FROM siswa WHERE kelas_id = ? ORDER BY nama',
    [kelasId],
  )
  return sendData(res, {
    siswa: rows.map((row) => ({
      id: row.id,
      nama: row.nama,
      nis: row.nis,
      tim: row.tim_default,
      loginTerakhir: row.login_terakhir,
    })),
  })
})

router.post('/kelas/:id/siswa', async (req, res) => {
  const kelasId = parseId(req.params.id)
  if (!kelasId) return invalid(res, 'ID kelas tidak valid.')
  const { nama, nis, tim = 'A' } = req.body || {}
  const textError = requireText(nama, 'Nama siswa') || requireText(nis, 'NIS')
  if (textError) return invalid(res, textError)
  if (!['A', 'B', 'C', 'D'].includes(tim)) return invalid(res, 'Tim harus A, B, C, atau D.')
  if (!(await ownedClass(req.guru.id, kelasId))) return sendData(res, null, 'Kelas tidak ditemukan.', 404)

  const [result] = await getDb().execute(
    'INSERT INTO siswa (kelas_id, nama, nis, tim_default) VALUES (?, ?, ?, ?)',
    [kelasId, nama.trim(), nis.trim(), tim],
  )
  return sendData(res, { id: result.insertId, kelasId, nama: nama.trim(), nis: nis.trim(), tim }, 'Siswa ditambahkan', 201)
})

router.put('/siswa/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID siswa tidak valid.')
  const [rows] = await getDb().execute(
    `SELECT s.* FROM siswa s JOIN kelas k ON k.id = s.kelas_id
     WHERE s.id = ? AND k.guru_id = ? LIMIT 1`,
    [id, req.guru.id],
  )
  const current = rows[0]
  if (!current) return sendData(res, null, 'Siswa tidak ditemukan.', 404)
  const nama = req.body?.nama ?? current.nama
  const nis = req.body?.nis ?? current.nis
  const tim = req.body?.tim ?? req.body?.timDefault ?? current.tim_default
  const textError = requireText(nama, 'Nama siswa') || requireText(nis, 'NIS')
  if (textError) return invalid(res, textError)
  if (!['A', 'B', 'C', 'D'].includes(tim)) return invalid(res, 'Tim harus A, B, C, atau D.')

  await getDb().execute(
    'UPDATE siswa SET nama = ?, nis = ?, tim_default = ? WHERE id = ?',
    [nama.trim(), nis.trim(), tim, id],
  )
  return sendData(res, { id }, 'Data siswa diperbarui')
})

router.delete('/siswa/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID siswa tidak valid.')
  const [result] = await getDb().execute(
    `DELETE s FROM siswa s JOIN kelas k ON k.id = s.kelas_id
     WHERE s.id = ? AND k.guru_id = ?`,
    [id, req.guru.id],
  )
  if (!result.affectedRows) return sendData(res, null, 'Siswa tidak ditemukan.', 404)
  return sendData(res, { id }, 'Siswa dihapus')
})

router.get('/sesi', async (req, res) => {
  const status = req.query.status
  if (status && !sessionStatuses.includes(status)) return invalid(res, 'Status sesi tidak valid.')
  const values = [req.guru.id]
  const statusSql = status ? ' AND s.status = ?' : ''
  if (status) values.push(status)
  const [rows] = await getDb().execute(
    `SELECT s.id, s.kuis_id, s.kelas_id, s.nama, s.template, s.mode, s.kode_room,
       s.status, s.jadwal, s.mulai_at, s.selesai_at, k.judul AS kuis_judul,
       c.nama AS kelas_nama,
       (SELECT COUNT(*) FROM soal q WHERE q.kuis_id = s.kuis_id) AS jumlah_soal
     FROM sesi s JOIN kuis k ON k.id = s.kuis_id JOIN kelas c ON c.id = s.kelas_id
     WHERE s.guru_id = ?${statusSql} ORDER BY s.id DESC`,
    values,
  )
  return sendData(res, {
    sesi: rows.map((row) => ({
      id: row.id,
      kuisId: row.kuis_id,
      kelasId: row.kelas_id,
      nama: row.nama,
      kuis: row.kuis_judul,
      kelas: row.kelas_nama,
      template: row.template,
      mode: row.mode,
      kodeRoom: row.kode_room,
      status: row.status,
      jadwal: row.jadwal,
      mulaiAt: row.mulai_at,
      selesaiAt: row.selesai_at,
      jumlahSoal: Number(row.jumlah_soal),
    })),
  })
})

router.post('/sesi', async (req, res) => {
  const body = req.body || {}
  const kuisId = parseId(body.kuisId ?? body.kuis)
  const kelasId = parseId(body.kelasId ?? body.kelas)
  if (!kuisId || !kelasId) return invalid(res, 'Kuis dan kelas wajib dipilih.')
  if (!templates.includes(body.template)) return invalid(res, 'Template sesi tidak valid.')
  const mode = body.mode || 'arena'
  if (!modes.includes(mode)) return invalid(res, 'Mode sesi tidak valid.')

  const [quiz, kelas] = await Promise.all([
    ownedQuiz(req.guru.id, kuisId),
    ownedClass(req.guru.id, kelasId),
  ])
  if (!quiz) return sendData(res, null, 'Kuis tidak ditemukan.', 404)
  if (!kelas) return sendData(res, null, 'Kelas tidak ditemukan.', 404)
  const nama = typeof body.nama === 'string' && body.nama.trim() ? body.nama.trim() : quiz.judul

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const kodeRoom = makeRoomCode()
    const [existing] = await getDb().execute('SELECT id FROM sesi WHERE kode_room = ? LIMIT 1', [kodeRoom])
    if (existing.length) continue
    const [result] = await getDb().execute(
      `INSERT INTO sesi (guru_id, kuis_id, kelas_id, nama, template, mode, kode_room, status, jadwal)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'draf', ?)`,
      [req.guru.id, kuisId, kelasId, nama, body.template, mode, kodeRoom, body.jadwal || null],
    )
    return sendData(res, { id: result.insertId, kodeRoom }, 'Sesi dibuat', 201)
  }
  return sendData(res, null, 'Gagal membuat kode room. Coba lagi.', 503)
})

router.put('/sesi/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID sesi tidak valid.')
  const [rows] = await getDb().execute('SELECT * FROM sesi WHERE id = ? AND guru_id = ? LIMIT 1', [id, req.guru.id])
  const current = rows[0]
  if (!current) return sendData(res, null, 'Sesi tidak ditemukan.', 404)
  const body = req.body || {}
  const nama = body.nama ?? current.nama
  const template = body.template ?? current.template
  const mode = body.mode ?? current.mode
  const status = body.status ?? current.status
  const jadwal = body.jadwal === undefined ? current.jadwal : body.jadwal
  const textError = requireText(nama, 'Nama sesi')
  if (textError) return invalid(res, textError)
  if (!templates.includes(template) || !modes.includes(mode) || !sessionStatuses.includes(status)) {
    return invalid(res, 'Template, mode, atau status sesi tidak valid.')
  }

  await getDb().execute(
    'UPDATE sesi SET nama = ?, template = ?, mode = ?, status = ?, jadwal = ? WHERE id = ? AND guru_id = ?',
    [nama.trim(), template, mode, status, jadwal || null, id, req.guru.id],
  )
  return sendData(res, { id }, 'Sesi diperbarui')
})

router.delete('/sesi/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return invalid(res, 'ID sesi tidak valid.')
  const [result] = await getDb().execute('DELETE FROM sesi WHERE id = ? AND guru_id = ?', [id, req.guru.id])
  if (!result.affectedRows) return sendData(res, null, 'Sesi tidak ditemukan.', 404)
  return sendData(res, { id }, 'Sesi dihapus')
})

router.get('/laporan/kelas/:id', async (req, res) => {
  const kelasId = parseId(req.params.id)
  if (!kelasId) return invalid(res, 'ID kelas tidak valid.')
  if (!(await ownedClass(req.guru.id, kelasId))) return sendData(res, null, 'Kelas tidak ditemukan.', 404)

  const [rows] = await getDb().execute(
    `SELECT q.bloom,
       ROUND(AVG(j.benar) * 100, 1) AS persen_benar,
       COUNT(*) AS jumlah_jawaban
     FROM jawaban j
     JOIN soal q ON q.id = j.soal_id
     JOIN siswa sw ON sw.id = j.siswa_id
     WHERE sw.kelas_id = ?
     GROUP BY q.bloom ORDER BY q.bloom`,
    [kelasId],
  )
  return sendData(res, {
    kelasId,
    perBloom: rows.map((row) => ({
      bloom: row.bloom,
      persenBenar: Number(row.persen_benar),
      jumlahJawaban: Number(row.jumlah_jawaban),
    })),
  })
})

export default router
