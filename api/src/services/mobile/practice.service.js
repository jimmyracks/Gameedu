import { HttpError } from '../../middleware/errorHandler.js'
import * as practiceRepository from '../../repositories/mobile/practice.repository.js'

const confidenceLevels = ['ragu', 'cukup', 'yakin']

export async function listAvailable(siswaId) {
  const rows = await practiceRepository.listAvailable(siswaId)
  return {
    latihan: rows.map((row) => ({
      id: row.id,
      judul: row.judul,
      mapel: row.mapel,
      bab: row.bab,
      kelasSasaran: row.kelas_sasaran,
      jumlahSoal: Number(row.jumlah_soal),
    })),
  }
}

export async function start(siswaId, kuisId) {
  const kuis = await practiceRepository.findStudentQuiz(siswaId, kuisId)
  if (!kuis) throw new HttpError(404, 'Latihan tidak ditemukan untuk kelasmu.')
  const questions = await practiceRepository.loadQuestions(kuisId)
  if (!questions.length) throw new HttpError(409, 'Kuis belum memiliki soal.')

  const id = await practiceRepository.createAttempt(siswaId, kuisId)
  return { id, kuisId, judul: kuis.judul, soal: questions }
}

export async function submitAnswer(siswaId, latihanId, input) {
  if (!Number.isSafeInteger(input.waktuMs) || input.waktuMs < 0) {
    throw new HttpError(400, 'Waktu jawaban tidak valid.')
  }
  if (!confidenceLevels.includes(input.yakin)) {
    throw new HttpError(400, 'Keyakinan harus ragu, cukup, atau yakin.')
  }

  const attempt = await practiceRepository.findOpenAttempt(latihanId, siswaId)
  if (!attempt) throw new HttpError(404, 'Percobaan tidak ditemukan atau sudah selesai.')
  const question = await practiceRepository.findQuestion(input.soalId, attempt.kuis_id)
  if (!question) throw new HttpError(404, 'Soal tidak ditemukan dalam latihan.')
  if (await practiceRepository.hasAnswered(latihanId, input.soalId)) {
    throw new HttpError(409, 'Jawaban untuk soal ini sudah dikirim.')
  }

  let optionId = null
  let writtenAnswer = null
  let correct
  if (question.tipe === 'isian') {
    if (typeof input.isian !== 'string' || !input.isian.trim()) {
      throw new HttpError(400, 'Jawaban isian wajib diisi.')
    }
    writtenAnswer = input.isian.trim()
    const key = await practiceRepository.findWrittenAnswerKey(input.soalId)
    correct = Boolean(
      key && key.teks.trim().toLocaleLowerCase() === writtenAnswer.toLocaleLowerCase(),
    )
  } else {
    const option = await practiceRepository.findOption(
      input.soalId,
      input.optionId,
      input.letter,
    )
    if (!option) throw new HttpError(400, 'Pilihan jawaban tidak valid.')
    optionId = option.id
    correct = Boolean(option.is_kunci)
  }

  try {
    await practiceRepository.insertAnswer({
      siswaId,
      soalId: input.soalId,
      optionId,
      latihanId,
      writtenAnswer,
      correct,
      waktuMs: input.waktuMs,
      yakin: input.yakin,
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new HttpError(409, 'Jawaban untuk soal ini sudah dikirim.')
    }
    throw error
  }

  const remaining = await practiceRepository.countRemaining(attempt.kuis_id, latihanId)
  await practiceRepository.updateAttemptScore(latihanId, remaining)
  return {
    percobaanId: latihanId,
    soalId: input.soalId,
    diterima: true,
    selesai: remaining === 0,
  }
}

export async function getResult(siswaId, latihanId) {
  const attempt = await practiceRepository.findAttemptResult(latihanId, siswaId)
  if (!attempt) throw new HttpError(404, 'Percobaan tidak ditemukan.')
  if (!attempt.selesai_at) throw new HttpError(409, 'Latihan belum selesai.')

  const [bloom, wrong] = await Promise.all([
    practiceRepository.loadBloomResults(latihanId, attempt.kuis_id),
    practiceRepository.loadWrongAnswers(latihanId, attempt.kuis_id),
  ])
  return {
    id: attempt.id,
    judul: attempt.judul,
    skor: attempt.skor,
    mulaiAt: attempt.mulai_at,
    selesaiAt: attempt.selesai_at,
    akurasiBloom: bloom.map((row) => ({
      bloom: row.bloom,
      jumlahSoal: Number(row.jumlah_soal),
      jumlahBenar: Number(row.jumlah_benar || 0),
      persenBenar: row.jumlah_soal
        ? Math.round((Number(row.jumlah_benar || 0) / Number(row.jumlah_soal)) * 100)
        : 0,
    })),
    soalSalah: wrong.map((row, index) => ({
      nomor: index + 1,
      soalId: row.id,
      teks: row.teks,
      bloom: row.bloom,
    })),
  }
}
