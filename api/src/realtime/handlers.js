import { getDb } from '../config/db.js'
import {
  advanceTerritoryTurn,
  BOARD_SIZE,
  buildTerritoryPayload,
  cellToPosition,
  DEFAULT_TILE_VALUE,
  parseCellInput,
  TOTAL_CELLS,
} from './territory.js'

const activeSessions = new Map()

function roomName(sessionId) {
  return `sesi:${sessionId}`
}

function reply(acknowledge, data, pesan = 'Berhasil', status = 200) {
  if (typeof acknowledge === 'function') {
    acknowledge({ data, pesan, status })
  }
}

function publicQuestion(question, options, index, state = {}) {
  return {
    soalId: question.id,
    nomor: index + 1,
    tipe: question.tipe,
    teks: question.teks,
    opsi: question.tipe === 'isian'
      ? []
      : options.map(({ huruf, teks }) => ({ huruf, teks })),
    durasiDetik: question.durasi_detik,
    mulaiAt: state.questionShownAt,
    jawabanDibuka: state.revealed,
  }
}

async function loadSessionState(sessionId) {
  if (activeSessions.has(sessionId)) {
    return activeSessions.get(sessionId)
  }
  const [rows] = await getDb().execute(
    'SELECT state_json FROM sesi_state WHERE sesi_id = ? LIMIT 1',
    [sessionId],
  )
  if (!rows[0]?.state_json) return null
  const parsed = JSON.parse(rows[0].state_json)
  activeSessions.set(sessionId, parsed)
  return parsed
}

async function saveSessionState(sessionId, state) {
  activeSessions.set(sessionId, state)
  await getDb().execute(
    `INSERT INTO sesi_state (sesi_id, state_json) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)`,
    [sessionId, JSON.stringify(state)],
  )
}

async function deleteSessionState(sessionId) {
  activeSessions.delete(sessionId)
  await getDb().execute('DELETE FROM sesi_state WHERE sesi_id = ?', [sessionId])
}

async function loadQuestion(soalId) {
  const [questions] = await getDb().execute('SELECT * FROM soal WHERE id = ? LIMIT 1', [soalId])
  const question = questions[0]
  if (!question) return null
  const [options] = await getDb().execute(
    'SELECT id, huruf, teks FROM opsi WHERE soal_id = ? ORDER BY huruf',
    [soalId],
  )
  return { question, options }
}

async function loadSessionPlayers(sessionId, template, answeredIds = new Set()) {
  const [players] = await getDb().execute(
    `SELECT sw.id, sw.nama, ps.tim, ps.poin
     FROM peserta_sesi ps JOIN siswa sw ON sw.id = ps.siswa_id
     WHERE ps.sesi_id = ? ORDER BY ps.poin DESC, ps.id ASC`,
    [sessionId],
  )
  let capturedByStudent = new Map()
  if (template === 'rebut_sawah') {
    const [tiles] = await getDb().execute(
      `SELECT pemilik_siswa_id, COUNT(*) AS jumlah
       FROM petak_sawah
       WHERE sesi_id = ? AND status = 'dikuasai' AND pemilik_siswa_id IS NOT NULL
       GROUP BY pemilik_siswa_id`,
      [sessionId],
    )
    capturedByStudent = new Map(tiles.map((row) => [String(row.pemilik_siswa_id), Number(row.jumlah)]))
  }
  return players.map((player) => {
    const id = String(player.id)
    const entry = {
      id,
      name: player.nama,
      team: player.tim,
      score: Number(player.poin),
      answered: answeredIds.has(id),
    }
    if (template === 'rebut_sawah') {
      entry.capturedTiles = capturedByStudent.get(id) || 0
    }
    return entry
  })
}

async function loadTerritoryRows(sessionId) {
  const [rows] = await getDb().execute(
    `SELECT baris, kolom, nilai, tim_pemilik, pemilik_siswa_id, status
     FROM petak_sawah WHERE sesi_id = ? ORDER BY baris, kolom`,
    [sessionId],
  )
  return rows
}

async function emitToRole(io, sessionId, role, event, payload) {
  const sockets = await io.in(roomName(sessionId)).fetchSockets()
  for (const socket of sockets) {
    if (socket.data.user?.role === role) socket.emit(event, payload)
  }
}

async function emitQuestion(io, sessionId, state) {
  const current = await loadQuestion(state.questionIds[state.index])
  if (!current) throw new Error('Soal sesi tidak ditemukan.')
  state.currentQuestionId = current.question.id
  state.questionShownAt = Date.now()
  state.revealed = false
  await saveSessionState(sessionId, state)
  io.to(roomName(sessionId)).emit(
    'question:show',
    publicQuestion(current.question, current.options, state.index, state),
  )
}

async function emitLeaderboard(io, sessionId, template) {
  const players = await loadSessionPlayers(sessionId, template)
  io.to(roomName(sessionId)).emit('leaderboard:update', players.map((player) => ({
    id: player.id,
    nama: player.name,
    tim: player.team,
    poin: player.score,
    ...(template === 'rebut_sawah' ? { capturedTiles: player.capturedTiles } : {}),
  })))
  return players
}

async function evaluateAnswer(current, payload) {
  if (current.question.tipe === 'isian') {
    const raw = payload.isian ?? payload.answer
    if (typeof raw !== 'string' || !raw.trim()) {
      return { error: { data: null, pesan: 'Jawaban isian wajib diisi.', status: 400 } }
    }
    const writtenAnswer = raw.trim()
    const [keys] = await getDb().execute(
      'SELECT teks FROM opsi WHERE soal_id = ? AND is_kunci = TRUE LIMIT 1',
      [current.question.id],
    )
    if (!keys[0]) return { error: { data: null, pesan: 'Kunci jawaban belum tersedia.', status: 409 } }
    const correct = keys[0].teks.trim().toLocaleLowerCase() === writtenAnswer.toLocaleLowerCase()
    return { selected: null, writtenAnswer, correct }
  }

  const rawOption = payload.opsi ?? payload.answer
  const selected = current.options.find((option) => (
    option.huruf === String(rawOption || '').toUpperCase()
    || Number(option.id) === Number(payload.opsiId)
  ))
  if (!selected) return { error: { data: null, pesan: 'Pilihan jawaban tidak valid.', status: 400 } }
  const [keys] = await getDb().execute(
    'SELECT id FROM opsi WHERE soal_id = ? AND is_kunci = TRUE LIMIT 1',
    [current.question.id],
  )
  return {
    selected,
    writtenAnswer: null,
    correct: Number(selected.id) === Number(keys[0]?.id),
  }
}

async function skipTerritoryTurn(io, sessionId, state, actorName) {
  const nextState = advanceTerritoryTurn(state, state.questionIds)
  nextState.lastTurn = {
    playerName: actorName || 'Guru',
    cell: -1,
    correct: false,
    skipped: true,
  }
  await emitQuestion(io, sessionId, nextState)
  const players = await loadSessionPlayers(sessionId, 'rebut_sawah')
  const rows = await loadTerritoryRows(sessionId)
  const territory = buildTerritoryPayload(rows, nextState, players)
  io.to(roomName(sessionId)).emit('sawah:update', {
    ...territory,
    players,
    finished: false,
  })
  return { state: nextState, territory }
}

function registerEvent(socket, event, handler) {
  socket.on(event, async (payload = {}, acknowledge) => {
    try {
      const { data = null, pesan = 'Berhasil', status = 200 } = await handler(payload || {}, socket)
      reply(acknowledge, data, pesan, status)
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        reply(acknowledge, null, 'Jawaban untuk soal ini sudah dikirim.', 409)
        return
      }
      console.error(`Realtime ${event} gagal:`, error)
      reply(acknowledge, null, 'Terjadi kesalahan pada server.', 500)
    }
  })
}

export function registerRealtimeHandlers(io) {
  io.on('connection', (socket) => {
    registerEvent(socket, 'room:join', async (payload, client) => {
      const code = typeof payload.kodeRoom === 'string' ? payload.kodeRoom.trim() : ''
      if (!/^\d{6}$/.test(code)) return { data: null, pesan: 'Kode room tidak valid.', status: 400 }
      const [sessions] = await getDb().execute(
        `SELECT s.id, s.guru_id, s.kelas_id, s.kuis_id, s.status, s.template,
           s.nama, s.kode_room, k.judul AS kuis, k.mapel, k.bab,
           c.nama AS kelas, (SELECT COUNT(*) FROM soal WHERE kuis_id = s.kuis_id) AS jumlah_soal
         FROM sesi s JOIN kuis k ON k.id = s.kuis_id
         JOIN kelas c ON c.id = s.kelas_id
         WHERE s.kode_room = ? LIMIT 1`,
        [code],
      )
      const session = sessions[0]
      if (!session || session.status === 'selesai') {
        return { data: null, pesan: 'Room tidak ditemukan atau sudah selesai.', status: 404 }
      }
      const gameType = session.template === 'rebut_sawah' ? 'territory_grid' : 'speed_clash'
      let state = await loadSessionState(session.id)

      if (client.data.user.role === 'Guru') {
        if (String(session.guru_id) !== client.data.user.id) {
          return { data: null, pesan: 'Guru tidak memiliki akses ke room ini.', status: 403 }
        }
        if (session.status === 'berlangsung' && !state) {
          return {
            data: null,
            pesan: 'Status realtime sesi tidak tersedia. Buat sesi baru untuk melanjutkan.',
            status: 409,
          }
        }
        client.data.sesiId = session.id
        client.data.host = true
        await client.join(roomName(session.id))
        await getDb().execute(
          'UPDATE smartboard SET terakhir_aktif = NOW() WHERE guru_id = ?',
          [client.data.user.id],
        )
        const answeredIds = new Set()
        if (state) {
          const [answers] = await getDb().execute(
            'SELECT siswa_id FROM jawaban WHERE sesi_id = ? AND soal_id = ?',
            [session.id, state.currentQuestionId],
          )
          for (const answer of answers) answeredIds.add(String(answer.siswa_id))
          const current = await loadQuestion(state.currentQuestionId)
          if (current) client.emit(
            'question:show',
            publicQuestion(current.question, current.options, state.index, state),
          )
        }
        const players = await loadSessionPlayers(session.id, session.template, answeredIds)
        let territory = null
        if (session.template === 'rebut_sawah' && state) {
          const rows = await loadTerritoryRows(session.id)
          territory = buildTerritoryPayload(rows, state, players)
        }
        return {
          data: {
            sesiId: session.id,
            peran: 'host',
            players,
            territory,
            sesi: {
              id: String(session.id),
              code: session.kode_room,
              title: session.nama,
              subject: session.mapel,
              chapter: session.bab,
              quizTitle: session.kuis,
              className: session.kelas,
              gameType,
              status: session.status,
              questionCount: Number(session.jumlah_soal),
            },
          },
          pesan: 'Smartboard bergabung',
        }
      }

      if (client.data.user.role !== 'Murid') {
        return { data: null, pesan: 'Peran tidak dapat bergabung ke room.', status: 403 }
      }
      const [students] = await getDb().execute(
        'SELECT id, kelas_id, nama, tim_default FROM siswa WHERE id = ? LIMIT 1',
        [client.data.user.id],
      )
      const student = students[0]
      if (!student || Number(student.kelas_id) !== Number(session.kelas_id)) {
        return { data: null, pesan: 'Siswa bukan anggota kelas room ini.', status: 403 }
      }
      if (session.status === 'berlangsung' && !state) {
        return {
          data: null,
          pesan: 'Status realtime sesi tidak tersedia. Minta guru membuat sesi baru.',
          status: 409,
        }
      }

      await getDb().execute(
        `INSERT INTO peserta_sesi (sesi_id, siswa_id, tim)
         VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE tim = VALUES(tim)`,
        [session.id, student.id, student.tim_default],
      )
      client.data.sesiId = session.id
      client.data.siswaId = student.id
      await client.join(roomName(session.id))
      await emitToRole(io, session.id, 'Guru', 'room:player-joined', {
        id: String(student.id),
        nama: student.nama,
        tim: student.tim_default,
      })

      if (state && session.template === 'rebut_sawah') {
        const turnOrder = state.turnOrder || []
        if (!turnOrder.includes(String(student.id))) {
          state = {
            ...state,
            turnOrder: [...turnOrder, String(student.id)],
            currentPlayerId: state.currentPlayerId || String(student.id),
          }
          await saveSessionState(session.id, state)
        }
      }

      let yourAnswer = null
      if (state) {
        const [answers] = await getDb().execute(
          `SELECT o.huruf, j.isian FROM jawaban j
           LEFT JOIN opsi o ON o.id = j.opsi_id
           WHERE j.sesi_id = ? AND j.soal_id = ? AND j.siswa_id = ? LIMIT 1`,
          [session.id, state.currentQuestionId, student.id],
        )
        yourAnswer = answers[0]?.huruf || answers[0]?.isian || null
        const current = await loadQuestion(state.currentQuestionId)
        if (current) client.emit(
          'question:show',
          publicQuestion(current.question, current.options, state.index, state),
        )
        if (state.revealed) {
          const [[answer]] = await getDb().execute(
            `SELECT j.siswa_id, j.benar, ps.poin
             FROM peserta_sesi ps LEFT JOIN jawaban j
               ON j.sesi_id = ps.sesi_id AND j.siswa_id = ps.siswa_id AND j.soal_id = ?
             WHERE ps.sesi_id = ? AND ps.siswa_id = ? LIMIT 1`,
            [state.currentQuestionId, session.id, student.id],
          )
          const [[key]] = await getDb().execute(
            `SELECT o.huruf, o.teks, q.pembahasan, q.tipe
             FROM opsi o JOIN soal q ON q.id = o.soal_id
             WHERE o.soal_id = ? AND o.is_kunci = TRUE LIMIT 1`,
            [state.currentQuestionId],
          )
          if (key) client.emit('answer:result', {
            dijawab: Boolean(answer?.siswa_id),
            benar: Boolean(answer?.benar),
            poin: Number(answer?.poin || 0),
            kunci: key.tipe === 'isian' ? key.teks : key.huruf,
            pembahasan: key.pembahasan,
          })
        }
      }
      const players = await loadSessionPlayers(session.id, session.template)
      let territory = null
      if (session.template === 'rebut_sawah' && state) {
        const rows = await loadTerritoryRows(session.id)
        territory = buildTerritoryPayload(rows, state, players)
        io.to(roomName(session.id)).emit('sawah:update', {
          ...territory,
          players,
          finished: false,
        })
      }
      return {
        data: {
          sesiId: session.id,
          tim: student.tim_default,
          yourAnswer,
          players,
          territory,
          sesi: {
            id: String(session.id),
            code: session.kode_room,
            title: session.nama,
            subject: session.mapel,
            chapter: session.bab,
            quizTitle: session.kuis,
            className: session.kelas,
            gameType,
            status: session.status,
            questionCount: Number(session.jumlah_soal),
          },
        },
        pesan: 'Berhasil bergabung',
      }
    })

    registerEvent(socket, 'room:leave', async (_payload, client) => {
      if (!client.data.sesiId) return { data: null, pesan: 'Tidak sedang berada di room.' }
      await client.leave(roomName(client.data.sesiId))
      delete client.data.sesiId
      delete client.data.host
      delete client.data.siswaId
      return { data: null, pesan: 'Berhasil keluar dari room.' }
    })

    registerEvent(socket, 'game:start', async (payload, client) => {
      const sessionId = Number(payload.sesiId || client.data.sesiId)
      if (!Number.isSafeInteger(sessionId) || !client.data.host || client.data.sesiId !== sessionId) {
        return { data: null, pesan: 'Hanya host room yang dapat memulai game.', status: 403 }
      }
      const [sessions] = await getDb().execute(
        `SELECT id, kuis_id, status, template FROM sesi
         WHERE id = ? AND guru_id = ? LIMIT 1`,
        [sessionId, client.data.user.id],
      )
      const session = sessions[0]
      if (!session || !['draf', 'terjadwal'].includes(session.status)) {
        return { data: null, pesan: 'Sesi tidak ditemukan atau sudah dimulai.', status: 409 }
      }
      const [questions] = await getDb().execute(
        'SELECT id FROM soal WHERE kuis_id = ? ORDER BY id',
        [session.kuis_id],
      )
      if (!questions.length) return { data: null, pesan: 'Kuis belum memiliki soal.', status: 409 }
      await getDb().execute(
        "UPDATE sesi SET status = 'berlangsung', mulai_at = NOW() WHERE id = ?",
        [sessionId],
      )

      const state = {
        template: session.template,
        questionIds: questions.map((question) => question.id),
        index: 0,
        currentQuestionId: null,
        questionShownAt: Date.now(),
        revealed: false,
      }

      if (session.template === 'rebut_sawah') {
        const players = await loadSessionPlayers(sessionId, 'rebut_sawah')
        for (let cell = 0; cell < TOTAL_CELLS; cell += 1) {
          const { baris, kolom } = cellToPosition(cell)
          await getDb().execute(
            `INSERT INTO petak_sawah (sesi_id, baris, kolom, nilai, tim_pemilik, pemilik_siswa_id, status)
             VALUES (?, ?, ?, ?, NULL, NULL, 'kosong')
             ON DUPLICATE KEY UPDATE tim_pemilik = NULL, pemilik_siswa_id = NULL, status = 'kosong'`,
            [sessionId, baris, kolom, DEFAULT_TILE_VALUE],
          )
        }
        state.turnIndex = 0
        state.turnOrder = players.map((player) => player.id)
        state.currentPlayerId = players[0]?.id || null
        state.lastTurn = null
        await emitQuestion(io, sessionId, state)
        const rows = await loadTerritoryRows(sessionId)
        const territory = buildTerritoryPayload(rows, state, players)
        io.to(roomName(sessionId)).emit('sawah:update', {
          ...territory,
          players,
          finished: false,
        })
        return { data: { sesiId: sessionId, territory }, pesan: 'Rebut Sawah dimulai' }
      }

      await emitQuestion(io, sessionId, state)
      return { data: { sesiId: sessionId }, pesan: 'Game dimulai' }
    })

    registerEvent(socket, 'answer:submit', async (payload, client) => {
      const state = client.data.sesiId ? await loadSessionState(client.data.sesiId) : null
      const soalId = Number(payload.soalId)
      const waktuMs = Number(payload.waktuMs)
      if (!client.data.siswaId || !state) {
        return { data: null, pesan: 'Siswa belum bergabung ke game aktif.', status: 403 }
      }
      if (state.template === 'rebut_sawah') {
        return { data: null, pesan: 'Gunakan event sawah:pick untuk sesi Rebut Sawah.', status: 409 }
      }
      if (soalId !== Number(state.currentQuestionId) || state.revealed) {
        return { data: null, pesan: 'Soal tidak aktif atau sudah ditutup.', status: 409 }
      }
      if (!Number.isSafeInteger(waktuMs) || waktuMs < 0) {
        return { data: null, pesan: 'Waktu jawaban tidak valid.', status: 400 }
      }

      const current = await loadQuestion(state.currentQuestionId)
      if (!current) return { data: null, pesan: 'Soal aktif tidak ditemukan.', status: 404 }
      const evaluated = await evaluateAnswer(current, payload)
      if (evaluated.error) return evaluated.error

      await getDb().execute(
        `INSERT INTO jawaban (siswa_id, soal_id, opsi_id, sesi_id, isian, benar, waktu_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          client.data.siswaId,
          state.currentQuestionId,
          evaluated.selected?.id || null,
          client.data.sesiId,
          evaluated.writtenAnswer,
          evaluated.correct,
          Math.max(0, Date.now() - state.questionShownAt),
        ],
      )
      const [[count]] = await getDb().execute(
        'SELECT COUNT(*) AS sudah FROM jawaban WHERE sesi_id = ? AND soal_id = ?',
        [client.data.sesiId, state.currentQuestionId],
      )
      const [[total]] = await getDb().execute(
        'SELECT COUNT(*) AS total FROM peserta_sesi WHERE sesi_id = ?',
        [client.data.sesiId],
      )
      await emitToRole(io, client.data.sesiId, 'Guru', 'answer:count', {
        sudah: Number(count.sudah),
        total: Number(total.total),
        siswaId: String(client.data.siswaId),
      })
      return { data: { diterima: true }, pesan: 'Jawaban diterima' }
    })

    registerEvent(socket, 'answer:reveal', async (payload, client) => {
      const sessionId = client.data.sesiId
      const state = sessionId ? await loadSessionState(sessionId) : null
      if (!client.data.host || !state) {
        return { data: null, pesan: 'Hanya host room yang dapat membuka jawaban.', status: 403 }
      }
      if (state.template === 'rebut_sawah') {
        return { data: null, pesan: 'Sesi Rebut Sawah langsung memproses giliran melalui sawah:pick.', status: 409 }
      }
      if (Number(payload.soalId) !== Number(state.currentQuestionId) || state.revealed) {
        return { data: null, pesan: 'Soal tidak aktif atau sudah dibuka.', status: 409 }
      }
      const [keys] = await getDb().execute(
        `SELECT o.id, o.huruf, o.teks, q.pembahasan, q.tipe
         FROM opsi o JOIN soal q ON q.id = o.soal_id
         WHERE o.soal_id = ? AND o.is_kunci = TRUE LIMIT 1`,
        [state.currentQuestionId],
      )
      const key = keys[0]
      if (!key) return { data: null, pesan: 'Kunci jawaban belum tersedia.', status: 409 }
      state.revealed = true
      await saveSessionState(sessionId, state)

      await getDb().execute(
        `UPDATE peserta_sesi ps SET ps.poin = (
           SELECT COUNT(*) * 100 FROM jawaban j
           WHERE j.sesi_id = ps.sesi_id AND j.siswa_id = ps.siswa_id AND j.benar = TRUE
         ) WHERE ps.sesi_id = ?`,
        [sessionId],
      )
      const [answers] = await getDb().execute(
        `SELECT j.siswa_id, j.benar, ps.poin
         FROM peserta_sesi ps LEFT JOIN jawaban j
           ON j.sesi_id = ps.sesi_id AND j.siswa_id = ps.siswa_id AND j.soal_id = ?
         WHERE ps.sesi_id = ?`,
        [state.currentQuestionId, sessionId],
      )
      const answerByStudent = new Map(answers.map((answer) => [String(answer.siswa_id), answer]))
      const clients = await io.in(roomName(sessionId)).fetchSockets()
      for (const studentSocket of clients) {
        if (studentSocket.data.user?.role !== 'Murid') continue
        const answer = answerByStudent.get(String(studentSocket.data.siswaId))
        studentSocket.emit('answer:result', {
          dijawab: Boolean(answer?.siswa_id),
          benar: Boolean(answer?.benar),
          poin: Number(answer?.poin || 0),
          kunci: key.tipe === 'isian' ? key.teks : key.huruf,
          pembahasan: key.pembahasan,
        })
      }

      await emitLeaderboard(io, sessionId, state.template)
      return {
        data: {
          soalId: state.currentQuestionId,
          kunci: key.tipe === 'isian' ? key.teks : key.huruf,
          pembahasan: key.pembahasan,
        },
        pesan: 'Jawaban dibuka',
      }
    })

    registerEvent(socket, 'sawah:pick', async (payload, client) => {
      const sessionId = client.data.sesiId
      const state = sessionId ? await loadSessionState(sessionId) : null
      if (!client.data.siswaId || !state || state.template !== 'rebut_sawah') {
        return { data: null, pesan: 'Siswa belum bergabung ke sesi Rebut Sawah aktif.', status: 403 }
      }
      if (state.currentPlayerId && String(client.data.siswaId) !== String(state.currentPlayerId)) {
        return { data: null, pesan: 'Belum giliranmu untuk memilih petak.', status: 403 }
      }
      const cell = parseCellInput(payload)
      if (cell === null) {
        return { data: null, pesan: `Petak harus antara 0-${TOTAL_CELLS - 1} atau baris/kolom 1-${BOARD_SIZE}.`, status: 400 }
      }
      const { baris, kolom } = cellToPosition(cell)
      const [tiles] = await getDb().execute(
        'SELECT id, nilai, status FROM petak_sawah WHERE sesi_id = ? AND baris = ? AND kolom = ? LIMIT 1',
        [sessionId, baris, kolom],
      )
      const tile = tiles[0]
      if (!tile) return { data: null, pesan: 'Petak sawah tidak ditemukan.', status: 404 }
      if (tile.status !== 'kosong') return { data: null, pesan: 'Petak sudah terisi.', status: 409 }

      const current = await loadQuestion(state.currentQuestionId)
      if (!current) return { data: null, pesan: 'Soal aktif tidak ditemukan.', status: 404 }
      const evaluated = await evaluateAnswer(current, payload)
      if (evaluated.error) return evaluated.error

      const [[participant]] = await getDb().execute(
        `SELECT ps.tim, sw.nama
         FROM peserta_sesi ps JOIN siswa sw ON sw.id = ps.siswa_id
         WHERE ps.sesi_id = ? AND ps.siswa_id = ? LIMIT 1`,
        [sessionId, client.data.siswaId],
      )
      if (!participant) return { data: null, pesan: 'Peserta tidak ditemukan di sesi ini.', status: 404 }

      await getDb().execute(
        `INSERT INTO jawaban (siswa_id, soal_id, opsi_id, sesi_id, isian, benar, waktu_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE opsi_id = VALUES(opsi_id), isian = VALUES(isian),
           benar = VALUES(benar), waktu_ms = VALUES(waktu_ms)`,
        [
          client.data.siswaId,
          state.currentQuestionId,
          evaluated.selected?.id || null,
          sessionId,
          evaluated.writtenAnswer,
          evaluated.correct,
          Math.max(0, Date.now() - state.questionShownAt),
        ],
      )

      if (evaluated.correct) {
        await getDb().execute(
          `UPDATE petak_sawah
           SET tim_pemilik = ?, pemilik_siswa_id = ?, status = 'dikuasai'
           WHERE id = ?`,
          [participant.tim, client.data.siswaId, tile.id],
        )
        await getDb().execute(
          'UPDATE peserta_sesi SET poin = poin + ? WHERE sesi_id = ? AND siswa_id = ?',
          [Number(tile.nilai || DEFAULT_TILE_VALUE), sessionId, client.data.siswaId],
        )
      } else {
        await getDb().execute(
          `UPDATE petak_sawah
           SET tim_pemilik = NULL, pemilik_siswa_id = NULL, status = 'netral'
           WHERE id = ?`,
          [tile.id],
        )
      }

      const [[filled]] = await getDb().execute(
        "SELECT COUNT(*) AS total FROM petak_sawah WHERE sesi_id = ? AND status <> 'kosong'",
        [sessionId],
      )
      const finished = Number(filled.total) >= TOTAL_CELLS
      const lastTurn = {
        playerId: String(client.data.siswaId),
        playerName: participant.nama,
        cell,
        baris,
        kolom,
        correct: evaluated.correct,
        skipped: false,
      }

      if (finished) {
        await getDb().execute(
          "UPDATE sesi SET status = 'selesai', selesai_at = NOW() WHERE id = ?",
          [sessionId],
        )
        await deleteSessionState(sessionId)
        const finalState = { ...state, lastTurn }
        const players = await emitLeaderboard(io, sessionId, 'rebut_sawah')
        const rows = await loadTerritoryRows(sessionId)
        const territory = buildTerritoryPayload(rows, finalState, players)
        io.to(roomName(sessionId)).emit('sawah:update', {
          ...territory,
          players,
          finished: true,
        })
        io.to(roomName(sessionId)).emit('game:end', {
          juara: players[0]?.name || null,
          skorAkhir: players.map((player) => ({
            id: player.id,
            nama: player.name,
            tim: player.team,
            poin: player.score,
            capturedTiles: player.capturedTiles,
          })),
        })
        return { data: { selesai: true, benar: evaluated.correct, territory }, pesan: 'Papan penuh, permainan selesai' }
      }

      const nextState = advanceTerritoryTurn({ ...state, lastTurn }, state.questionIds)
      await emitQuestion(io, sessionId, nextState)
      const players = await emitLeaderboard(io, sessionId, 'rebut_sawah')
      const rows = await loadTerritoryRows(sessionId)
      const territory = buildTerritoryPayload(rows, nextState, players)
      io.to(roomName(sessionId)).emit('sawah:update', {
        ...territory,
        players,
        finished: false,
      })
      return { data: { benar: evaluated.correct, territory }, pesan: 'Giliran diproses' }
    })

    registerEvent(socket, 'sawah:skip', async (_payload, client) => {
      const sessionId = client.data.sesiId
      const state = sessionId ? await loadSessionState(sessionId) : null
      if (!client.data.host || !state || state.template !== 'rebut_sawah') {
        return { data: null, pesan: 'Hanya host yang dapat melewati giliran Rebut Sawah.', status: 403 }
      }
      const players = await loadSessionPlayers(sessionId, 'rebut_sawah')
      const currentPlayer = players.find((player) => player.id === String(state.currentPlayerId))
      const { territory } = await skipTerritoryTurn(io, sessionId, state, currentPlayer?.name || 'Guru')
      return { data: { territory }, pesan: 'Giliran dilewati' }
    })

    registerEvent(socket, 'question:next', async (_payload, client) => {
      const sessionId = client.data.sesiId
      const state = sessionId ? await loadSessionState(sessionId) : null
      if (!client.data.host || !state) {
        return { data: null, pesan: 'Hanya host room yang dapat melanjutkan soal.', status: 403 }
      }
      if (state.template === 'rebut_sawah') {
        const players = await loadSessionPlayers(sessionId, 'rebut_sawah')
        const currentPlayer = players.find((player) => player.id === String(state.currentPlayerId))
        const { territory } = await skipTerritoryTurn(io, sessionId, state, currentPlayer?.name || 'Guru')
        return { data: { territory }, pesan: 'Giliran dilewati' }
      }
      if (!state.revealed) return { data: null, pesan: 'Buka jawaban sebelum melanjutkan.', status: 409 }
      state.index += 1
      if (state.index >= state.questionIds.length) {
        await getDb().execute(
          "UPDATE sesi SET status = 'selesai', selesai_at = NOW() WHERE id = ?",
          [sessionId],
        )
        await deleteSessionState(sessionId)
        const players = await loadSessionPlayers(sessionId, state.template)
        const finalScores = players.map((row) => ({
          id: row.id,
          nama: row.name,
          tim: row.team,
          poin: row.score,
        }))
        io.to(roomName(sessionId)).emit('game:end', {
          juara: finalScores[0]?.nama || null,
          skorAkhir: finalScores,
        })
        return { data: { selesai: true }, pesan: 'Game selesai' }
      }
      await emitQuestion(io, sessionId, state)
      return { data: { nomor: state.index + 1 }, pesan: 'Soal berikutnya dimulai' }
    })
  })
}

export { publicQuestion }
