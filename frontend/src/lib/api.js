const storageKey = 'gameedu.frontend-demo'
const userKey = 'gameedu.frontend-user'

const demoQuestions = [
  {
    subject: 'Matematika',
    chapter: 'Bilangan',
    questionType: 'Pilihan ganda',
    bloomLevel: 'C2',
    difficulty: 'Mudah',
    durationSeconds: 30,
    prompt: 'Berapakah hasil 8 × 7?',
    options: ['54', '56', '64', '48'].map((text) => ({ text })),
    correctOption: 'B',
    explanation: 'Delapan dikali tujuh sama dengan lima puluh enam.',
  },
  {
    subject: 'IPA',
    chapter: 'Sistem Organ',
    questionType: 'Pilihan ganda',
    bloomLevel: 'C2',
    difficulty: 'Mudah',
    durationSeconds: 30,
    prompt: 'Organ yang memompa darah ke seluruh tubuh adalah?',
    options: ['Paru-paru', 'Lambung', 'Jantung', 'Ginjal'].map((text) => ({ text })),
    correctOption: 'C',
    explanation: 'Jantung memompa darah ke seluruh tubuh.',
  },
  {
    subject: 'Bahasa Indonesia',
    chapter: 'Teks Cerita',
    questionType: 'Pilihan ganda',
    bloomLevel: 'C3',
    difficulty: 'Sedang',
    durationSeconds: 30,
    prompt: 'Apa gagasan utama dalam sebuah paragraf?',
    options: ['Ide pokok', 'Kalimat penutup', 'Kata sulit', 'Judul buku'].map((text) => ({ text })),
    correctOption: 'A',
    explanation: 'Gagasan utama adalah ide pokok yang dibahas dalam paragraf.',
  },
]

function readState() {
  const saved = window.localStorage.getItem(storageKey)
  return saved
    ? JSON.parse(saved)
    : { users: [], questions: [], classes: [], rooms: [], history: [] }
}

function saveState(state) {
  window.localStorage.setItem(storageKey, JSON.stringify(state))
}

function currentUser(state) {
  const saved = window.localStorage.getItem(userKey)
  if (!saved) throw new Error('Silakan masuk terlebih dahulu.')
  return state.users.find((user) => user.id === JSON.parse(saved).id)
}

function nextCode(existingCodes, length = 6) {
  let code
  do {
    code = Array.from({ length }, () => Math.floor(Math.random() * 10)).join('')
  } while (existingCodes.includes(code))
  return code
}

function getPlayerAnswer(player, questionIndex) {
  return player.answers?.[questionIndex]
    ?? (player.answerQuestion === questionIndex ? player.answerChoice : null)
}

function ensureTeacherDemoData(state, user) {
  if (!state.questions.some((question) => question.teacherId === user.id)) {
    state.questions.push(...demoQuestions.map((question, index) => ({
      ...question,
      options: question.options.map((option, optionIndex) => ({
        ...option,
        id: String.fromCharCode(65 + optionIndex),
      })),
      id: `demo-question-${user.id}-${index}`,
      teacherId: user.id,
      reviewStatus: 'Disetujui',
      createdAt: new Date().toISOString(),
    })))
  }
}

function toRoomSummary(room, user) {
  const firstQuestion = room.questions[0]
  return {
    code: room.code,
    title: room.gameType === 'territory_grid' ? 'Territory Grid' : 'Speed Clash',
    gameType: room.gameType,
    hostName: room.hostName,
    ownedByMe: room.hostId === user.id,
    subject: firstQuestion?.subject || 'Matematika',
    chapter: firstQuestion?.chapter || 'Bilangan',
    playerCount: room.players.length,
    questionCount: room.questions.length,
    currentQuestion: room.currentQuestion,
    finished: room.finished,
    joined: room.players.some((player) => player.id === user.id),
    boardProgress: room.territory?.filledCount ?? null,
  }
}

function toRoomDetails(room, user) {
  const question = room.questions[room.currentQuestion] || room.questions[0]
  return {
    code: room.code,
    title: room.gameType === 'territory_grid' ? 'Territory Grid' : 'Speed Clash',
    gameType: room.gameType,
    hostName: room.hostName,
    subject: question?.subject || 'Matematika',
    chapter: question?.chapter || 'Bilangan',
    currentQuestion: room.currentQuestion,
    questionCount: room.questions.length,
    durationSeconds: question?.durationSeconds || 30,
    question: question
      ? {
          prompt: question.prompt,
          subject: question.subject,
          chapter: question.chapter,
          options: question.options.map((option) => ({
            id: option.id,
            label: option.text,
          })),
        }
      : null,
    questionStartedAt: room.questionStartedAt,
    finished: room.finished,
    players: room.players.map((player) => ({
      ...player,
      answered: getPlayerAnswer(player, room.currentQuestion) !== null,
      capturedTiles: room.gameType === 'territory_grid' ? Math.floor(player.score / 100) : null,
    })),
    yourAnswer: room.players.some((player) => player.id === user.id)
      ? getPlayerAnswer(room.players.find((player) => player.id === user.id), room.currentQuestion)
      : null,
    answerReview: [],
    territory: room.territory
      ? {
          ...room.territory,
          currentPlayerName: room.players.find((player) => player.id === room.territory.currentPlayerId)?.name || null,
        }
      : null,
  }
}

function getTeacherQuestions(state, user) {
  const questions = state.questions.filter((question) => question.teacherId === user.id)
  return {
    questions,
    summary: {
      total: questions.length,
      reviewed: questions.filter((question) => question.reviewStatus === 'Disetujui').length,
      hots: questions.filter((question) => ['C4', 'C5', 'C6'].includes(question.bloomLevel)).length,
    },
  }
}

function getTeacherClasses(state, user) {
  return state.classes
    .filter((classItem) => classItem.teacherId === user.id)
    .map((classItem) => {
      const students = state.users
        .filter((candidate) => candidate.role === 'Murid' && candidate.classCode === classItem.classCode)
        .map(({ id, name, email }) => ({ id, name, email }))
      return { ...classItem, students, studentCount: students.length }
    })
}

function getTeacherReports(state, user) {
  const rooms = state.rooms.filter((room) => room.hostId === user.id)
  const classes = getTeacherClasses(state, user)
  const students = classes.flatMap((classItem) => classItem.students.map((student) => ({
    classId: classItem.id,
    className: classItem.name,
    studentId: student.id,
    studentName: student.name,
    completedSessions: 0,
    totalPoints: 0,
    bestScore: 0,
  })))
  return {
    summary: {
      completedSessions: rooms.filter((room) => room.finished).length,
      activeSessions: rooms.filter((room) => !room.finished).length,
      studentsPlayed: rooms.reduce((total, room) => total + room.players.length, 0),
    },
    completedRooms: rooms.filter((room) => room.finished).map((room) => ({
      code: room.code,
      gameType: room.gameType,
      createdAt: room.createdAt,
      studentCount: room.players.length,
      highestScore: Math.max(0, ...room.players.map((player) => player.score)),
    })),
    classPerformance: classes.map((classItem) => ({
      id: classItem.id,
      name: classItem.name,
      classCode: classItem.classCode,
      studentCount: classItem.studentCount,
      studentsPlayed: 0,
      participations: 0,
      averageScore: 0,
    })),
    studentPerformance: students,
    questionAnalytics: [],
  }
}

function readBody(options) {
  return options.body ? JSON.parse(options.body) : {}
}

export async function apiRequest(url, options = {}) {
  const method = options.method || 'GET'
  const body = readBody(options)
  const state = readState()

  if (url === '/api/auth/me' && method === 'GET') {
    return { user: currentUser(state) }
  }
  if (url === '/api/auth/logout' && method === 'POST') {
    window.localStorage.removeItem(userKey)
    return { ok: true }
  }
  if (url === '/api/auth/register' && method === 'POST') {
    if (state.users.some((user) => user.email.toLowerCase() === String(body.email).toLowerCase())) {
      throw new Error('Email sudah terdaftar di pratinjau ini.')
    }
    const user = {
      id: `demo-${Date.now()}`,
      name: body.name || 'Pengguna Demo',
      email: body.email || 'demo@example.test',
      role: body.role || 'Murid',
      school: body.school || '',
      classCode: body.classCode || '',
    }
    state.users.push(user)
    saveState(state)
    return { user }
  }
  if (url === '/api/auth/login' && method === 'POST') {
    let user = state.users.find((candidate) => candidate.email.toLowerCase() === String(body.email || '').toLowerCase())
    if (!user) {
      user = {
        id: `demo-${Date.now()}`,
        name: body.role === 'Guru' ? 'Guru Demo' : 'Murid Demo',
        email: body.email || 'demo@example.test',
        role: body.role || 'Murid',
        school: '',
        classCode: '',
      }
      state.users.push(user)
    }
    if (user.role !== body.role) throw new Error('Pilih jenis akun yang sesuai.')
    window.localStorage.setItem(userKey, JSON.stringify({ id: user.id }))
    saveState(state)
    return { user }
  }

  const user = currentUser(state)
  if (url === '/api/teacher/questions' && method === 'GET') {
    ensureTeacherDemoData(state, user)
    saveState(state)
    return getTeacherQuestions(state, user)
  }
  if (url === '/api/teacher/questions' && method === 'POST') {
    const question = {
      ...body,
      id: `demo-question-${Date.now()}`,
      teacherId: user.id,
      reviewStatus: 'Disetujui',
      createdAt: new Date().toISOString(),
    }
    state.questions.unshift(question)
    saveState(state)
    return { question }
  }
  const questionMatch = url.match(/^\/api\/teacher\/questions\/([^/]+)$/)
  if (questionMatch && method === 'PUT') {
    const index = state.questions.findIndex((question) => question.id === questionMatch[1] && question.teacherId === user.id)
    if (index < 0) throw new Error('Soal tidak ditemukan di data pratinjau.')
    state.questions[index] = { ...state.questions[index], ...body }
    saveState(state)
    return { question: state.questions[index] }
  }
  if (questionMatch && method === 'DELETE') {
    state.questions = state.questions.filter((question) => question.id !== questionMatch[1] || question.teacherId !== user.id)
    saveState(state)
    return { ok: true }
  }

  if (url === '/api/teacher/classes' && method === 'GET') {
    return { classes: getTeacherClasses(state, user) }
  }
  if (url === '/api/teacher/classes' && method === 'POST') {
    const classItem = {
      id: `demo-class-${Date.now()}`,
      teacherId: user.id,
      name: body.name || 'Kelas Demo',
      classCode: nextCode(state.classes.map((item) => item.classCode), 6),
      studentCount: 0,
      students: [],
    }
    state.classes.push(classItem)
    saveState(state)
    return { class: classItem }
  }
  if (url === '/api/teacher/reports' && method === 'GET') {
    return getTeacherReports(state, user)
  }
  if (url === '/api/rooms' && method === 'GET') {
    const rooms = state.rooms.filter((room) => !room.finished)
    const progress = { completedSessions: 0, totalPoints: 0, bestScore: 0 }
    return { rooms: rooms.map((room) => toRoomSummary(room, user)), progress }
  }
  if (url === '/api/rooms/history' && method === 'GET') {
    return { history: state.history.filter((item) => item.userId === user.id), leaderboard: [] }
  }
  if (url === '/api/rooms' && method === 'POST') {
    ensureTeacherDemoData(state, user)
    const approvedQuestions = state.questions.filter((question) => question.teacherId === user.id && question.reviewStatus === 'Disetujui')
    const selectedQuestions = approvedQuestions
      .filter((question) => (!body.subject || question.subject === body.subject)
        && (!body.chapter || question.chapter === body.chapter))
      .slice(0, Number(body.questionCount) || approvedQuestions.length || demoQuestions.length)
    if (!selectedQuestions.length) throw new Error('Belum ada soal tersedia untuk pilihan materi ini.')
    const questions = selectedQuestions.map((question) => ({
      ...question,
      options: question.options.map((option, index) => ({
        id: option.id || String.fromCharCode(65 + index),
        text: option.text,
      })),
    }))
    const room = {
      code: nextCode(state.rooms.map((item) => item.code)),
      hostId: user.id,
      hostName: user.name,
      gameType: body.gameType === 'territory_grid' ? 'territory_grid' : 'speed_clash',
      questions,
      currentQuestion: 0,
      questionStartedAt: Date.now(),
      finished: false,
      createdAt: new Date().toISOString(),
      players: [],
      territory: body.gameType === 'territory_grid'
        ? {
            board: Array(25).fill(null),
            boardSize: 5,
            turnIndex: 0,
            turnCount: 0,
            currentPlayerId: null,
            currentPlayerName: null,
            filledCount: 0,
            capturedCount: 0,
            lastTurn: null,
          }
        : null,
    }
    state.rooms.unshift(room)
    saveState(state)
    return { room: toRoomDetails(room, user) }
  }
  if (url === '/api/rooms/join' && method === 'POST') {
    const room = state.rooms.find((item) => item.code === String(body.code))
    if (!room) throw new Error('Kode arena demo tidak ditemukan.')
    if (!room.players.some((player) => player.id === user.id)) {
      const firstPlayer = room.players.length === 0
      room.players.push({
        id: user.id,
        name: user.name,
        score: 0,
        answerQuestion: -1,
        answerChoice: null,
        answers: {},
      })
      if (firstPlayer) room.questionStartedAt = Date.now()
      if (room.territory) {
        if (!room.territory.currentPlayerId) room.territory.currentPlayerId = user.id
        room.territory.turnCount += 1
        room.territory.currentPlayerName = room.players.find((player) => player.id === room.territory.currentPlayerId)?.name || null
      }
    }
    saveState(state)
    return { room: toRoomDetails(room, user) }
  }
  const roomMatch = url.match(/^\/api\/rooms\/(\d{6})(?:\/(answer|next|previous|claim))?$/)
  if (roomMatch) {
    const room = state.rooms.find((item) => item.code === roomMatch[1])
    if (!room) throw new Error('Arena pratinjau tidak ditemukan.')
    const action = roomMatch[2]
    if (!action && method === 'GET') return { room: toRoomDetails(room, user) }
    if (action === 'answer' && method === 'POST') {
      const player = room.players.find((item) => item.id === user.id)
      const question = room.questions[room.currentQuestion]
      if (player && question) {
        const previousAnswer = getPlayerAnswer(player, room.currentQuestion)
        const wasCorrect = previousAnswer === question.correctOption
        const isCorrect = body.answer === question.correctOption
        player.answerQuestion = room.currentQuestion
        player.answerChoice = body.answer
        player.answers = {
          ...player.answers,
          [room.currentQuestion]: body.answer,
        }
        player.score += (isCorrect ? 100 : 0) - (wasCorrect ? 100 : 0)
      }
    }
    if (action === 'claim' && method === 'POST' && room.territory) {
      const player = room.players.find((item) => item.id === user.id)
      const cell = Number(body.cell)
      if (player && Number.isInteger(cell) && cell >= 0 && cell < 25 && room.territory.board[cell] === null) {
        const question = room.questions[room.currentQuestion]
        const correct = body.answer === question.correctOption
        room.territory.board[cell] = correct ? user.id : 'neutral'
        if (correct) player.score += 100
        room.territory.filledCount = room.territory.board.filter(Boolean).length
        room.territory.capturedCount = room.territory.board.filter((tile) => tile && tile !== 'neutral').length
        room.territory.turnIndex += 1
        room.territory.lastTurn = { playerName: user.name, cell, correct, skipped: false }
        room.currentQuestion = (room.currentQuestion + 1) % room.questions.length
        if (room.territory.filledCount === 25) room.finished = true
      }
    }
    if ((action === 'next' || action === 'previous') && method === 'POST') {
      const questionIndex = Number(body.questionIndex)
      if (Number.isInteger(questionIndex) && questionIndex !== room.currentQuestion) {
        return { room: toRoomDetails(room, user) }
      }
      if (action === 'previous') {
        if (room.gameType !== 'territory_grid' && room.currentQuestion > 0) {
          room.currentQuestion -= 1
          room.questionStartedAt = Date.now()
        }
      } else if (room.gameType === 'territory_grid' && room.territory) {
        room.territory.turnIndex += 1
        room.territory.lastTurn = { playerName: 'Guru', skipped: true, correct: false, cell: -1 }
        room.currentQuestion = (room.currentQuestion + 1) % room.questions.length
      } else if (room.currentQuestion + 1 >= room.questions.length) {
        room.finished = true
      } else {
        room.currentQuestion += 1
        room.questionStartedAt = Date.now()
      }
    }
    saveState(state)
    return { room: toRoomDetails(room, user) }
  }

  throw new Error(`Endpoint pratinjau belum tersedia: ${method} ${url}`)
}
