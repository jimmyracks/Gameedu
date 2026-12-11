import { getDb } from './config/db.js'
import { hashPassword } from './security/password.js'

const teacherEmail = process.env.SEED_TEACHER_EMAIL?.trim().toLowerCase()
const teacherPassword = process.env.SEED_TEACHER_PASSWORD
const classCode = process.env.SEED_CLASS_CODE?.trim().toUpperCase()
const studentNis = process.env.SEED_STUDENT_NIS?.trim()

if (!teacherEmail || !teacherPassword || teacherPassword.length < 8 || !classCode || !studentNis) {
  throw new Error(
    'Seed belum dikonfigurasi. Isi SEED_TEACHER_EMAIL, SEED_TEACHER_PASSWORD (min. 8 karakter), SEED_CLASS_CODE, dan SEED_STUDENT_NIS.',
  )
}

const database = getDb()
const connection = await database.getConnection()
let transactionStarted = false

try {
  await connection.beginTransaction()
  transactionStarted = true

  const [teachers] = await connection.execute(
    'SELECT id FROM guru WHERE email = ? LIMIT 1',
    [teacherEmail],
  )
  let teacherId = teachers[0]?.id
  if (!teacherId) {
    const [result] = await connection.execute(
      `INSERT INTO guru (nama, email, password_hash, mapel, sekolah)
       VALUES (?, ?, ?, ?, ?)`,
      [
        'Guru Demo',
        teacherEmail,
        await hashPassword(teacherPassword),
        'Matematika',
        'Sekolah Demo',
      ],
    )
    teacherId = result.insertId
  }

  const [classes] = await connection.execute(
    'SELECT id, guru_id FROM kelas WHERE kode_gabung = ? LIMIT 1',
    [classCode],
  )
  if (classes[0] && Number(classes[0].guru_id) !== Number(teacherId)) {
    throw new Error('Kode kelas seed sudah dipakai guru lain.')
  }
  let classId = classes[0]?.id
  if (!classId) {
    const [result] = await connection.execute(
      'INSERT INTO kelas (guru_id, nama, tahun_ajaran, kode_gabung) VALUES (?, ?, ?, ?)',
      [teacherId, 'Kelas Demo', '2026/2027', classCode],
    )
    classId = result.insertId
  }

  const [students] = await connection.execute(
    'SELECT id FROM siswa WHERE kelas_id = ? AND nis = ? LIMIT 1',
    [classId, studentNis],
  )
  if (!students[0]) {
    await connection.execute(
      'INSERT INTO siswa (kelas_id, nama, nis, tim_default) VALUES (?, ?, ?, ?)',
      [classId, 'Murid Demo', studentNis, 'A'],
    )
  }

  const quizTitle = 'Kuis Demo GameEdu'
  const [quizzes] = await connection.execute(
    'SELECT id FROM kuis WHERE guru_id = ? AND judul = ? LIMIT 1',
    [teacherId, quizTitle],
  )
  let quizId = quizzes[0]?.id
  if (!quizId) {
    const [result] = await connection.execute(
      `INSERT INTO kuis (guru_id, judul, mapel, bab, kelas_sasaran, status)
       VALUES (?, ?, ?, ?, ?, 'siap')`,
      [teacherId, quizTitle, 'Matematika', 'Bilangan', 'Kelas Demo'],
    )
    quizId = result.insertId
  }

  const questionText = 'Berapakah hasil 8 × 7?'
  const [questions] = await connection.execute(
    'SELECT id FROM soal WHERE kuis_id = ? AND teks = ? LIMIT 1',
    [quizId, questionText],
  )
  let questionId = questions[0]?.id
  if (!questionId) {
    const [result] = await connection.execute(
      `INSERT INTO soal (kuis_id, tipe, teks, bloom, kesulitan, durasi_detik, pembahasan)
       VALUES (?, 'pilihan_ganda', ?, 'C2', 'mudah', 30, ?)`,
      [quizId, questionText, 'Delapan dikali tujuh sama dengan lima puluh enam.'],
    )
    questionId = result.insertId
  }

  const options = [
    { huruf: 'A', teks: '54', isCorrect: false },
    { huruf: 'B', teks: '56', isCorrect: true },
    { huruf: 'C', teks: '64', isCorrect: false },
    { huruf: 'D', teks: '48', isCorrect: false },
  ]
  for (const option of options) {
    await connection.execute(
      `INSERT INTO opsi (soal_id, huruf, teks, is_kunci)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE teks = VALUES(teks), is_kunci = VALUES(is_kunci)`,
      [questionId, option.huruf, option.teks, option.isCorrect],
    )
  }

  await connection.commit()
  transactionStarted = false
  console.log(`Seed selesai. Guru: ${teacherEmail}; kode kelas: ${classCode}; NIS murid: ${studentNis}.`)
} catch (error) {
  if (transactionStarted) await connection.rollback()
  throw error
} finally {
  connection.release()
  await database.end()
}
