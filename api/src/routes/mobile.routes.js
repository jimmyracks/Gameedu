import { Router } from 'express'
import { getDb } from '../config/db.js'
import { authSiswa } from '../middleware/authSiswa.js'
import { createAccessToken } from '../middleware/authToken.js'
import { registerStudentAccount } from '../services/studentRegistration.js'
import practiceRoutes from './mobile/practice.routes.js'
import { invalid, requireText, sendData } from './response.js'

const router = Router()

router.post('/daftar', async (req, res) => {
  const result = await registerStudentAccount(req.body || {})
  return sendData(res, result.data, result.pesan, result.status)
})

router.post('/masuk', async (req, res) => {
  const codeError = requireText(req.body?.kodeKelas, 'Kode kelas')
  const nisError = requireText(req.body?.nis, 'NIS')
  if (codeError || nisError) return invalid(res, codeError || nisError)

  const [rows] = await getDb().execute(
    `SELECT sw.id, sw.nama, sw.tim_default, c.id AS kelas_id, c.nama AS kelas_nama
     FROM siswa sw JOIN kelas c ON c.id = sw.kelas_id
     WHERE c.kode_gabung = ? AND sw.nis = ? LIMIT 1`,
    [req.body.kodeKelas.trim().toUpperCase(), req.body.nis.trim()],
  )
  const siswa = rows[0]
  if (!siswa) return sendData(res, null, 'Kode kelas atau NIS tidak ditemukan', 404)

  await getDb().execute('UPDATE siswa SET login_terakhir = NOW() WHERE id = ?', [siswa.id])
  return sendData(res, {
    token: createAccessToken({ id: siswa.id, role: 'Murid' }),
    siswa: {
      id: siswa.id,
      nama: siswa.nama,
      kelas: siswa.kelas_nama,
      tim: siswa.tim_default,
    },
  }, 'Berhasil masuk')
})

router.use(authSiswa)

router.get('/beranda', async (req, res) => {
  const [sessions] = await getDb().execute(
    `SELECT s.id, s.nama, s.kode_room, s.template, s.status,
       k.judul AS kuis, k.mapel, k.bab
     FROM sesi s JOIN kuis k ON k.id = s.kuis_id
     JOIN siswa sw ON sw.kelas_id = s.kelas_id
     WHERE sw.id = ? AND s.status = 'berlangsung'
     ORDER BY s.id DESC`,
    [req.siswa.id],
  )
  const [stats] = await getDb().execute(
    `SELECT
       (SELECT COUNT(*) FROM latihan WHERE siswa_id = ?) AS jumlah_latihan,
       (SELECT COUNT(*) FROM jawaban WHERE siswa_id = ? AND latihan_id IS NOT NULL) AS jumlah_jawaban,
       (SELECT COALESCE(SUM(benar), 0) FROM jawaban WHERE siswa_id = ? AND latihan_id IS NOT NULL) AS jumlah_benar`,
    [req.siswa.id, req.siswa.id, req.siswa.id],
  )
  const [recent] = await getDb().execute(
    `SELECT l.id, l.skor, l.mulai_at, l.selesai_at, k.id AS kuis_id, k.judul
     FROM latihan l JOIN kuis k ON k.id = l.kuis_id
     WHERE l.siswa_id = ? ORDER BY l.mulai_at DESC LIMIT 5`,
    [req.siswa.id],
  )
  const summary = stats[0]
  return sendData(res, {
    sesiAktif: sessions,
    statistik: {
      jumlahLatihan: Number(summary.jumlah_latihan),
      jumlahJawaban: Number(summary.jumlah_jawaban),
      jumlahBenar: Number(summary.jumlah_benar),
      akurasiPersen: summary.jumlah_jawaban
        ? Math.round((summary.jumlah_benar / summary.jumlah_jawaban) * 100)
        : 0,
    },
    latihanTerakhir: recent.map((row) => ({
      id: row.id,
      kuisId: row.kuis_id,
      judul: row.judul,
      skor: row.skor,
      mulaiAt: row.mulai_at,
      selesaiAt: row.selesai_at,
    })),
  })
})

router.post('/sesi/gabung', async (req, res) => {
  const codeError = requireText(req.body?.kodeRoom, 'Kode room')
  if (codeError) return invalid(res, codeError)
  const code = req.body.kodeRoom.trim()
  if (!/^\d{6}$/.test(code)) return invalid(res, 'Kode room harus terdiri dari 6 angka.')

  const [sessions] = await getDb().execute(
    `SELECT s.id, s.kode_room, s.status, s.template, s.nama, s.kuis_id,
       sw.tim_default, k.judul AS kuis, k.mapel, k.bab,
       (SELECT COUNT(*) FROM soal q WHERE q.kuis_id = s.kuis_id) AS jumlah_soal
     FROM sesi s JOIN siswa sw ON sw.kelas_id = s.kelas_id
     JOIN kuis k ON k.id = s.kuis_id
     WHERE s.kode_room = ? AND sw.id = ?
       AND s.status IN ('draf', 'terjadwal', 'berlangsung') LIMIT 1`,
    [code, req.siswa.id],
  )
  const session = sessions[0]
  if (!session) return sendData(res, null, 'Room tidak ditemukan atau bukan untuk kelasmu.', 404)

  await getDb().execute(
    `INSERT INTO peserta_sesi (sesi_id, siswa_id, tim)
     VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE tim = VALUES(tim)`,
    [session.id, req.siswa.id, session.tim_default],
  )
  return sendData(res, {
    sesiId: session.id,
    kodeRoom: session.kode_room,
    nama: session.nama,
    kuis: session.kuis,
    mapel: session.mapel,
    bab: session.bab,
    template: session.template,
    status: session.status,
    jumlahSoal: Number(session.jumlah_soal),
  }, 'Berhasil bergabung')
})

router.use(practiceRoutes)

router.get('/peringkat', async (req, res) => {
  const period = req.query.periode || 'minggu'
  const periodSql = {
    minggu: 'DATE_SUB(NOW(), INTERVAL 7 DAY)',
    bulan: 'DATE_SUB(NOW(), INTERVAL 30 DAY)',
    semua: 'NULL',
  }[period]
  if (!periodSql) return invalid(res, 'Periode harus minggu, bulan, atau semua.')

  const [students] = await getDb().execute(
    `SELECT sw.id, sw.nama, sw.tim_default AS tim,
       COALESCE(SUM(CASE WHEN se.id IS NOT NULL THEN ps.poin ELSE 0 END), 0) AS poin
     FROM siswa current
     JOIN siswa sw ON sw.kelas_id = current.kelas_id
     LEFT JOIN peserta_sesi ps ON ps.siswa_id = sw.id
     LEFT JOIN sesi se ON se.id = ps.sesi_id
       AND se.status = 'selesai'
       AND (${periodSql} IS NULL OR se.selesai_at >= ${periodSql})
     WHERE current.id = ? GROUP BY sw.id ORDER BY poin DESC, sw.nama`,
    [req.siswa.id],
  )
  const [teams] = await getDb().execute(
    `SELECT ps.tim, COALESCE(SUM(CASE WHEN se.id IS NOT NULL THEN ps.poin ELSE 0 END), 0) AS poin
     FROM siswa current
     JOIN siswa sw ON sw.kelas_id = current.kelas_id
     LEFT JOIN peserta_sesi ps ON ps.siswa_id = sw.id
     LEFT JOIN sesi se ON se.id = ps.sesi_id
       AND se.status = 'selesai'
       AND (${periodSql} IS NULL OR se.selesai_at >= ${periodSql})
     WHERE current.id = ? AND ps.tim IS NOT NULL GROUP BY ps.tim ORDER BY poin DESC, ps.tim`,
    [req.siswa.id],
  )
  return sendData(res, {
    periode: period,
    siswa: students.map((row, index) => ({
      peringkat: index + 1,
      siswaId: row.id,
      nama: row.nama,
      tim: row.tim,
      poin: Number(row.poin),
    })),
    tim: teams.map((row, index) => ({
      peringkat: index + 1,
      tim: row.tim,
      poin: Number(row.poin),
    })),
  })
})

export default router
