import { apiRequest, isPreviewMode } from './api.js'

const preview = isPreviewMode()

function mapQuestion(quiz, question) {
  const difficultyLabels = { mudah: 'Mudah', sedang: 'Sedang', sulit: 'Sulit' }
  const correctOption = question.opsi.find((option) => option.kunci)?.huruf || 'A'

  return {
    id: String(question.id),
    quizId: String(quiz.id),
    subject: quiz.mapel,
    chapter: quiz.bab,
    questionType: {
      pilihan_ganda: 'Pilihan ganda',
      benar_salah: 'Benar/Salah',
      isian: 'Isian',
    }[question.tipe] || question.tipe,
    bloomLevel: question.bloom,
    difficulty: difficultyLabels[question.kesulitan] || question.kesulitan,
    durationSeconds: question.durasiDetik,
    prompt: question.teks,
    options: question.opsi.map((option) => ({ id: option.huruf, text: option.teks })),
    correctOption,
    explanation: question.pembahasan || '',
    reviewStatus: quiz.status === 'siap' ? 'Disetujui' : 'Draf',
  }
}

async function loadQuizzes() {
  const { kuis = [] } = await apiRequest('/api/kuis')
  return Promise.all(kuis.map(async (quiz) => {
    const detail = await apiRequest(`/api/kuis/${quiz.id}`)
    return {
      id: String(detail.id),
      title: detail.judul,
      subject: detail.mapel,
      chapter: detail.bab,
      status: detail.status,
      questions: detail.soal.map((question) => mapQuestion(detail, question)),
    }
  }))
}

async function loadQuestions() {
  const quizzes = await loadQuizzes()
  const questions = quizzes.flatMap((quiz) => quiz.questions)
  return {
    questions,
    quizzes,
    summary: {
      total: questions.length,
      reviewed: questions.filter((question) => question.reviewStatus === 'Disetujui').length,
      hots: questions.filter((question) => ['C4', 'C5', 'C6'].includes(question.bloomLevel)).length,
    },
  }
}

async function loadClasses() {
  const { kelas = [] } = await apiRequest('/api/kelas')
  return Promise.all(kelas.map(async (item) => {
    const { siswa = [] } = await apiRequest(`/api/kelas/${item.id}/siswa`)
    return {
      id: String(item.id),
      name: item.nama,
      classCode: item.kodeGabung,
      academicYear: item.tahunAjaran,
      studentCount: item.jumlahSiswa,
      students: siswa.map((student) => ({
        id: String(student.id),
        name: student.nama,
        nis: student.nis,
        team: student.tim,
      })),
    }
  }))
}

async function loadSessions() {
  const { sesi = [] } = await apiRequest('/api/sesi')
  return sesi.map((session) => ({
    id: String(session.id),
    code: session.kodeRoom,
    title: session.nama,
    gameType: session.template === 'rebut_sawah' ? 'territory_grid' : 'speed_clash',
    status: session.status,
    className: session.kelas,
    quizTitle: session.kuis,
    questionCount: session.jumlahSoal,
    finished: session.status === 'selesai',
    ownedByMe: true,
  }))
}

async function loadReports(classes, sessions) {
  const classReports = await Promise.all(classes.map(async (classItem) => ({
    ...classItem,
    report: await apiRequest(`/api/laporan/kelas/${classItem.id}`),
  })))

  return {
    source: 'api',
    summary: {
      completedSessions: sessions.filter((session) => session.status === 'selesai').length,
      activeSessions: sessions.filter((session) => session.status === 'berlangsung').length,
      studentsPlayed: null,
    },
    classReports,
  }
}

export async function loadTeacherPageData(view) {
  if (preview) {
    if (view === 'overview') {
      const [questions, rooms, classes, reports] = await Promise.all([
        apiRequest('/api/teacher/questions'),
        apiRequest('/api/rooms'),
        apiRequest('/api/teacher/classes'),
        apiRequest('/api/teacher/reports'),
      ])
      return { questions, rooms: rooms.rooms, classes: classes.classes, reports }
    }
    if (view === 'questions' || view === 'createSession') {
      return { questions: await apiRequest('/api/teacher/questions') }
    }
    if (view === 'sessions') return { rooms: (await apiRequest('/api/rooms')).rooms }
    if (view === 'classes') return { classes: (await apiRequest('/api/teacher/classes')).classes }
    if (view === 'reports') return { reports: await apiRequest('/api/teacher/reports') }
    return {}
  }

  if (view === 'overview') {
    const [questionData, rooms, classes] = await Promise.all([
      loadQuestions(),
      loadSessions(),
      loadClasses(),
    ])
    const reports = await loadReports(classes, rooms)
    return { questions: questionData, rooms, classes, reports }
  }
  if (view === 'questions' || view === 'createSession') {
    const questionData = await loadQuestions()
    return { questions: questionData, quizzes: questionData.quizzes }
  }
  if (view === 'sessions') return { rooms: await loadSessions() }
  if (view === 'classes') return { classes: await loadClasses() }
  if (view === 'reports') {
    const [classes, sessions] = await Promise.all([loadClasses(), loadSessions()])
    return { reports: await loadReports(classes, sessions) }
  }
  return {}
}

export async function saveTeacherQuestion(question, editingQuestion) {
  if (preview) {
    const endpoint = editingQuestion
      ? `/api/teacher/questions/${editingQuestion.id}`
      : '/api/teacher/questions'
    return apiRequest(endpoint, {
      method: editingQuestion ? 'PUT' : 'POST',
      body: JSON.stringify(question),
    })
  }

  const payload = {
    teks: question.prompt,
    bloom: question.bloomLevel,
    kesulitan: question.difficulty.toLocaleLowerCase(),
    durasiDetik: Number(question.durationSeconds),
    pembahasan: question.explanation || null,
    opsi: question.options.map((option, index) => ({
      huruf: String.fromCharCode(65 + index),
      teks: option.text,
      kunci: String.fromCharCode(65 + index) === question.correctOption,
    })),
  }

  if (editingQuestion) {
    return apiRequest(`/api/soal/${editingQuestion.id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  }

  const quizzes = await loadQuizzes()
  let quiz = quizzes.find((item) => (
    item.subject === question.subject && item.chapter === question.chapter && item.status === 'siap'
  ))
  if (!quiz) {
    const created = await apiRequest('/api/kuis', {
      method: 'POST',
      body: JSON.stringify({
        judul: `${question.subject} - ${question.chapter}`,
        mapel: question.subject,
        bab: question.chapter,
        status: 'siap',
      }),
    })
    quiz = { id: String(created.id) }
  }

  return apiRequest('/api/soal', {
    method: 'POST',
    body: JSON.stringify({ ...payload, kuisId: quiz.id }),
  })
}

export function deleteTeacherQuestion(question) {
  return apiRequest(
    preview ? `/api/teacher/questions/${question.id}` : `/api/soal/${question.id}`,
    { method: 'DELETE' },
  )
}

export function createTeacherClass(name, academicYear) {
  if (preview) {
    return apiRequest('/api/teacher/classes', {
      method: 'POST',
      body: JSON.stringify({ name }),
    })
  }
  return apiRequest('/api/kelas', {
    method: 'POST',
    body: JSON.stringify({ nama: name, tahunAjaran: academicYear }),
  })
}

export function createTeacherSession(configuration, gameType) {
  if (preview) {
    return apiRequest('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ gameType, ...configuration }),
    })
  }
  return apiRequest('/api/sesi', {
    method: 'POST',
    body: JSON.stringify({
      kuisId: configuration.quizId,
      kelasId: configuration.classId,
      template: gameType === 'territory_grid' ? 'rebut_sawah' : 'speed_clash',
      mode: 'arena',
    }),
  })
}

export function openTeacherSession(code) {
  if (preview) return apiRequest(`/api/rooms/${code}`)
  return loadSessions().then((sessions) => {
    const session = sessions.find((item) => item.code === code)
    if (!session) throw new Error('Sesi tidak ditemukan atau bukan milik akun ini.')
    return {
      room: {
        ...session,
        sessionId: session.id,
        live: true,
        waitingForStart: session.status !== 'berlangsung',
        questionCount: session.questionCount,
      },
    }
  })
}
