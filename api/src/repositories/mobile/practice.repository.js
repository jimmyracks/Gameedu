import { getDb } from '../../config/db.js'

export async function listAvailable(siswaId) {
  const [rows] = await getDb().execute(
    `SELECT q.id, q.judul, q.mapel, q.bab, q.kelas_sasaran, COUNT(s.id) AS jumlah_soal
     FROM siswa sw JOIN kelas c ON c.id = sw.kelas_id
     JOIN kuis q ON q.status = 'siap'
       AND (q.kelas_sasaran IS NULL OR q.kelas_sasaran = ''
         OR LOWER(q.kelas_sasaran) IN ('semua', LOWER(c.nama)))
     LEFT JOIN soal s ON s.kuis_id = q.id
     WHERE sw.id = ? GROUP BY q.id ORDER BY q.id DESC`,
    [siswaId],
  )
  return rows
}

export async function findStudentQuiz(siswaId, kuisId) {
  const [rows] = await getDb().execute(
    `SELECT q.*, c.id AS kelas_id, c.nama AS kelas_nama
     FROM siswa sw
     JOIN kelas c ON c.id = sw.kelas_id
     JOIN kuis q ON q.status = 'siap'
       AND (q.kelas_sasaran IS NULL OR q.kelas_sasaran = ''
         OR LOWER(q.kelas_sasaran) IN ('semua', LOWER(c.nama)))
     WHERE sw.id = ? AND q.id = ? LIMIT 1`,
    [siswaId, kuisId],
  )
  return rows[0] || null
}

export async function loadQuestions(kuisId) {
  const [questions] = await getDb().execute(
    'SELECT id, tipe, teks, bloom, kesulitan, durasi_detik, pembahasan FROM soal WHERE kuis_id = ? ORDER BY id',
    [kuisId],
  )
  if (!questions.length) return []

  const placeholders = questions.map(() => '?').join(', ')
  const [options] = await getDb().execute(
    `SELECT id, soal_id, huruf, teks FROM opsi WHERE soal_id IN (${placeholders}) ORDER BY soal_id, huruf`,
    questions.map((question) => question.id),
  )
  const byQuestion = new Map()
  for (const option of options) {
    const list = byQuestion.get(option.soal_id) || []
    list.push({ id: option.id, huruf: option.huruf, teks: option.teks })
    byQuestion.set(option.soal_id, list)
  }
  return questions.map((question, index) => ({
    id: question.id,
    nomor: index + 1,
    tipe: question.tipe,
    teks: question.teks,
    bloom: question.bloom,
    kesulitan: question.kesulitan,
    durasiDetik: question.durasi_detik,
    opsi: byQuestion.get(question.id) || [],
  }))
}

export async function createAttempt(siswaId, kuisId) {
  const [result] = await getDb().execute(
    'INSERT INTO latihan (siswa_id, kuis_id) VALUES (?, ?)',
    [siswaId, kuisId],
  )
  return result.insertId
}

export async function findOpenAttempt(latihanId, siswaId) {
  const [rows] = await getDb().execute(
    `SELECT l.id, l.kuis_id FROM latihan l
     WHERE l.id = ? AND l.siswa_id = ? AND l.selesai_at IS NULL LIMIT 1`,
    [latihanId, siswaId],
  )
  return rows[0] || null
}

export async function findQuestion(soalId, kuisId) {
  const [rows] = await getDb().execute(
    'SELECT id, tipe, teks FROM soal WHERE id = ? AND kuis_id = ? LIMIT 1',
    [soalId, kuisId],
  )
  return rows[0] || null
}

export async function hasAnswered(latihanId, soalId) {
  const [rows] = await getDb().execute(
    'SELECT id FROM jawaban WHERE latihan_id = ? AND soal_id = ? LIMIT 1',
    [latihanId, soalId],
  )
  return rows.length > 0
}

export async function findWrittenAnswerKey(soalId) {
  const [rows] = await getDb().execute(
    'SELECT teks FROM opsi WHERE soal_id = ? AND is_kunci = TRUE LIMIT 1',
    [soalId],
  )
  return rows[0] || null
}

export async function findOption(soalId, optionId, letter) {
  const [rows] = await getDb().execute(
    `SELECT id, huruf, is_kunci FROM opsi
     WHERE soal_id = ? AND (id = ? OR huruf = ?)`,
    [soalId, optionId, letter],
  )
  return rows[0] || null
}

export async function insertAnswer(answer) {
  await getDb().execute(
    `INSERT INTO jawaban (siswa_id, soal_id, opsi_id, latihan_id, isian, benar, waktu_ms, yakin)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      answer.siswaId,
      answer.soalId,
      answer.optionId,
      answer.latihanId,
      answer.writtenAnswer,
      answer.correct,
      answer.waktuMs,
      answer.yakin,
    ],
  )
}

export async function countRemaining(kuisId, latihanId) {
  const [[{ remaining }]] = await getDb().execute(
    `SELECT COUNT(*) AS remaining FROM soal s
     LEFT JOIN jawaban j ON j.soal_id = s.id AND j.latihan_id = ?
     WHERE s.kuis_id = ? AND j.id IS NULL`,
    [latihanId, kuisId],
  )
  return Number(remaining)
}

export async function updateAttemptScore(latihanId, remaining) {
  await getDb().execute(
    `UPDATE latihan SET
       skor = (SELECT COUNT(*) FROM jawaban WHERE latihan_id = ? AND benar = TRUE),
       selesai_at = CASE WHEN ? = 0 THEN NOW() ELSE selesai_at END
     WHERE id = ?`,
    [latihanId, remaining, latihanId],
  )
}

export async function findAttemptResult(latihanId, siswaId) {
  const [rows] = await getDb().execute(
    `SELECT l.id, l.kuis_id, l.skor, l.mulai_at, l.selesai_at, q.judul
     FROM latihan l JOIN kuis q ON q.id = l.kuis_id
     WHERE l.id = ? AND l.siswa_id = ? LIMIT 1`,
    [latihanId, siswaId],
  )
  return rows[0] || null
}

export async function loadBloomResults(latihanId, kuisId) {
  const [rows] = await getDb().execute(
    `SELECT s.bloom, COUNT(*) AS jumlah_soal,
       SUM(CASE WHEN j.benar = TRUE THEN 1 ELSE 0 END) AS jumlah_benar
     FROM soal s LEFT JOIN jawaban j ON j.soal_id = s.id AND j.latihan_id = ?
     WHERE s.kuis_id = ? GROUP BY s.bloom ORDER BY s.bloom`,
    [latihanId, kuisId],
  )
  return rows
}

export async function loadWrongAnswers(latihanId, kuisId) {
  const [rows] = await getDb().execute(
    `SELECT s.id, s.teks, s.bloom
     FROM soal s JOIN jawaban j ON j.soal_id = s.id AND j.latihan_id = ?
     WHERE s.kuis_id = ? AND j.benar = FALSE ORDER BY s.id`,
    [latihanId, kuisId],
  )
  return rows
}
