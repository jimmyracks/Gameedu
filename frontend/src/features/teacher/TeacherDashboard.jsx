import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import TeacherSidebar from '../../components/sidebars/TeacherSidebar.jsx'
import PageHeading from './components/PageHeading.jsx'
import QuestionForm from './question-bank/QuestionForm.jsx'
import QuestionsPage from './question-bank/QuestionsPage.jsx'
import SessionSetupPage from './game-sessions/SessionSetupPage.jsx'
import SessionsPage from './game-sessions/SessionsPage.jsx'
import { isPreviewMode } from '../../services/api.js'
import {
  createTeacherClass,
  createTeacherSession,
  deleteTeacherQuestion,
  loadTeacherPageData,
  openTeacherSession,
  saveTeacherQuestion,
} from '../../services/teacherApi.js'
import './TeacherDashboard.css'

const previewMode = isPreviewMode()

const pageTitles = {
  overview: 'Dashboard Guru',
  questions: 'Bank Soal',
  sessions: 'Sesi Game',
  createSession: 'Buat Sesi Game',
  questionForm: 'Tambah Soal',
  classes: 'Kelas & Siswa',
  reports: 'Laporan',
  settings: 'Pengaturan',
}

const emptyQuestion = {
  subject: 'Matematika',
  chapter: '',
  questionType: 'Pilihan ganda',
  bloomLevel: 'C2',
  difficulty: 'Sedang',
  durationSeconds: 30,
  prompt: '',
  options: ['', '', '', ''],
  correctOption: 'A',
  explanation: '',
}

const teacherPaths = {
  overview: 'beranda',
  questions: 'bank-soal',
  sessions: 'sesi',
  createSession: 'sesi/buat',
  classes: 'kelas',
  reports: 'laporan',
  settings: 'pengaturan',
}

function teacherViewFromPath(pathname) {
  const path = pathname.replace(/^\/guru\/?/, '')
  if (path === 'bank-soal' || path.startsWith('soal/')) return 'questions'
  if (path === 'sesi/buat') return 'createSession'
  if (path.startsWith('sesi')) return 'sessions'
  if (path === 'kelas') return 'classes'
  if (path === 'laporan') return 'reports'
  if (path === 'pengaturan') return 'settings'
  return 'overview'
}

function questionEditIdFromPath(pathname) {
  const match = pathname.match(/^\/guru\/soal\/([^/]+)\/edit\/?$/)
  return match ? match[1] : null
}

function questionToForm(question) {
  return {
    subject: question.subject,
    chapter: question.chapter,
    questionType: question.questionType,
    bloomLevel: question.bloomLevel,
    difficulty: question.difficulty,
    durationSeconds: question.durationSeconds,
    prompt: question.prompt,
    options: question.options.map((option) => option.text),
    correctOption: question.correctOption,
    explanation: question.explanation,
  }
}

function teacherHistoryState(state) {
  return state?.usr?.asalinkTeacher || state?.asalinkTeacher
}

function getCurrentAcademicYear() {
  const now = new Date()
  const currentYear = now.getFullYear()
  const startsThisYear = now.getMonth() >= 6
  const startYear = startsThisYear ? currentYear : currentYear - 1
  return `${startYear}/${startYear + 1}`
}

export default function TeacherDashboard({ user, onLogout }) {
  const navigate = useNavigate()
  const { pathname, state: locationState } = useLocation()
  const { questionId } = useParams()
  const pathQuestionId = questionId || questionEditIdFromPath(pathname)
  const initialTeacherRoute = locationState?.asalinkTeacher
    || teacherHistoryState(window.history.state)
  const initialTeacherRouteIsCurrent = initialTeacherRoute?.userId === user.id
  const initialView = initialTeacherRouteIsCurrent
    ? initialTeacherRoute.view || 'overview'
    : teacherViewFromPath(pathname)
  const [activeView, setActiveView] = useState(
    initialView,
  )
  const [questions, setQuestions] = useState([])
  const [quizzes, setQuizzes] = useState([])
  const [questionSummary, setQuestionSummary] = useState({ total: 0, reviewed: 0, hots: 0 })
  const [rooms, setRooms] = useState([])
  const [classes, setClasses] = useState([])
  const [reports, setReports] = useState(null)
  const [pageLoading, setPageLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [questionFormOpen, setQuestionFormOpen] = useState(
    Boolean(
      (initialTeacherRouteIsCurrent && initialTeacherRoute.questionFormOpen)
      || pathname.endsWith('/soal/tambah')
      || pathQuestionId,
    ),
  )
  const [editingQuestion, setEditingQuestion] = useState(null)
  const [questionForm, setQuestionForm] = useState(emptyQuestion)
  const [savingQuestion, setSavingQuestion] = useState(false)
  const [className, setClassName] = useState('')
  const [classYear, setClassYear] = useState(getCurrentAcademicYear)
  const [savingClass, setSavingClass] = useState(false)
  const [logoutBusy, setLogoutBusy] = useState(false)
  const [selectedGame, setSelectedGame] = useState('speed_clash')

  const writeTeacherHistory = useCallback((route, replace = false) => {
    const questionPath = route.questionFormOpen
      ? route.questionId
        ? `soal/${encodeURIComponent(route.questionId)}/edit`
        : 'soal/tambah'
      : teacherPaths[route.view] || 'beranda'
    const path = route.roomCode
      ? `/arena/${route.gameType === 'territory_grid' ? 'sawah' : 'speed'}/${encodeURIComponent(route.roomCode)}`
      : `/guru/${questionPath}`
    navigate(path, {
      replace,
      state: { asalinkTeacher: route, room: route.room || null },
    })
  }, [navigate])

  useEffect(() => {
    const savedRoute = locationState?.asalinkTeacher
      || teacherHistoryState(window.history.state)
    if (savedRoute?.userId !== user.id) {
      const editQuestionId = questionEditIdFromPath(pathname)
      const view = teacherViewFromPath(pathname)
      writeTeacherHistory({
        view,
        questionFormOpen: pathname.endsWith('/soal/tambah') || Boolean(editQuestionId),
        questionId: editQuestionId,
        userId: user.id,
      }, true)
    }

    function restoreTeacherRoute(event) {
      const route = teacherHistoryState(event.state)
      const routeIsCurrent = route?.userId === user.id
      const currentPath = window.location.pathname
      const editQuestionId = questionEditIdFromPath(currentPath)
      const view = routeIsCurrent
        ? route.view || 'overview'
        : teacherViewFromPath(currentPath)
      setPageLoading(true)
      setError('')
      setActiveView(view)
      setQuestionFormOpen(Boolean(
        routeIsCurrent
          ? route.questionFormOpen
          : currentPath.endsWith('/soal/tambah') || editQuestionId,
      ))
      setEditingQuestion(null)
      setRefreshKey((key) => key + 1)
    }

    window.addEventListener('popstate', restoreTeacherRoute)
    return () => window.removeEventListener('popstate', restoreTeacherRoute)
  }, [locationState, navigate, pathname, user.id, writeTeacherHistory])

  useEffect(() => {
    let active = true
    loadTeacherPageData(activeView)
      .then((data) => {
        if (!active) return
        if (data.questions) {
          setQuestions(data.questions.questions)
          setQuestionSummary(data.questions.summary)
          setQuizzes(data.quizzes || data.questions.quizzes || [])
          if (questionFormOpen && pathQuestionId) {
            const question = data.questions.questions.find((item) => item.id === pathQuestionId)
            if (question) {
              setEditingQuestion(question)
              setQuestionForm(questionToForm(question))
            } else {
              setQuestionFormOpen(false)
              setEditingQuestion(null)
              setError('Soal tidak ditemukan di bank soal.')
              navigate('/guru/bank-soal', { replace: true })
            }
          }
        }
        if (data.rooms) setRooms(data.rooms)
        if (data.classes) setClasses(data.classes)
        if (data.reports) setReports(data.reports)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setPageLoading(false)
      })

    return () => { active = false }
  }, [activeView, navigate, pathQuestionId, questionFormOpen, refreshKey, user.id])

  function navigateToView(view) {
    writeTeacherHistory({ view, userId: user.id })
    setPageLoading(true)
    setNotice('')
    setError('')
    setQuestionFormOpen(false)
    setEditingQuestion(null)
    setActiveView(view)
  }

  function refreshCurrentPage() {
    setPageLoading(true)
    setRefreshKey((key) => key + 1)
  }

  function showQuestionForm(question = null) {
    writeTeacherHistory({
      view: activeView,
      questionFormOpen: true,
      questionId: question?.id,
      userId: user.id,
    })
    setError('')
    setNotice('')
    setEditingQuestion(question)
    setQuestionForm(question
      ? questionToForm(question)
      : { ...emptyQuestion, options: [...emptyQuestion.options] })
    setQuestionFormOpen(true)
  }

  function closeQuestionForm() {
    writeTeacherHistory({ view: 'questions', userId: user.id })
    setQuestionFormOpen(false)
    setEditingQuestion(null)
    setQuestionForm({ ...emptyQuestion, options: [...emptyQuestion.options] })
  }

  function updateOption(index, value) {
    setQuestionForm((current) => ({
      ...current,
      options: current.options.map((option, optionIndex) => optionIndex === index ? value : option),
    }))
  }

  async function saveQuestion(event) {
    event.preventDefault()
    setSavingQuestion(true)
    setError('')
    setNotice('')
    try {
      await saveTeacherQuestion({
        ...questionForm,
        durationSeconds: Number(questionForm.durationSeconds),
        options: questionForm.options.map((text) => ({ text })),
      }, editingQuestion)
      closeQuestionForm()
      setNotice(editingQuestion ? 'Soal berhasil diperbarui.' : 'Soal berhasil ditambahkan ke bank soal.')
      refreshCurrentPage()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSavingQuestion(false)
    }
  }

  async function deleteQuestion(question) {
    if (!window.confirm(`Hapus soal "${question.prompt}"?`)) return
    setError('')
    setNotice('')
    try {
      await deleteTeacherQuestion(question)
      setNotice('Soal berhasil dihapus.')
      refreshCurrentPage()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function createClass(event) {
    event.preventDefault()
    setSavingClass(true)
    setError('')
    setNotice('')
    try {
      const result = await createTeacherClass(className, classYear)
      setClassName('')
      setNotice(previewMode
        ? `Kelas ${result.class.name} berhasil dibuat. Bagikan kode ${result.class.classCode} kepada murid.`
        : `Kelas berhasil dibuat. Bagikan kode ${result.kodeGabung} kepada murid.`)
      refreshCurrentPage()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSavingClass(false)
    }
  }

  async function startSession(configuration) {
    setError('')
    setNotice('')
    try {
      const result = await createTeacherSession(configuration, selectedGame)
      if (previewMode) {
        writeTeacherHistory({
          view: activeView,
          roomCode: result.room.code,
          gameType: result.room.gameType,
          room: result.room,
          userId: user.id,
        })
      } else {
        navigateToView('sessions')
        const gameLabel = selectedGame === 'territory_grid' ? 'Territory Grid' : 'Speed Clash'
        setNotice(`Sesi draf dibuat. Buka sesi untuk menunggu murid dan memulai ${gameLabel}. Kode room: ${result.kodeRoom}.`)
      }
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  function openSessionSetup(gameType) {
    setSelectedGame(gameType === 'territory_grid' ? 'territory_grid' : 'speed_clash')
    navigateToView('createSession')
  }

  async function openSession(code) {
    setError('')
    try {
      const result = await openTeacherSession(code)
      writeTeacherHistory({
        view: activeView,
        roomCode: result.room.code,
        gameType: result.room.gameType,
        room: result.room,
        userId: user.id,
      })
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function copyRoomCode(code) {
    setError('')
    setNotice('')
    try {
      await navigator.clipboard.writeText(code)
      setNotice(`Kode arena ${code} berhasil disalin.`)
    } catch {
      setError('Kode arena tidak dapat disalin. Silakan salin kodenya secara manual.')
    }
  }

  async function logout() {
    setLogoutBusy(true)
    setError('')
    try {
      await onLogout()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLogoutBusy(false)
    }
  }

  function exportReports() {
    if (!reports) {
      setError('Data laporan belum siap diekspor.')
      return
    }

    const records = reports.source === 'api'
      ? [
          ['Jenis', 'Nama', 'Detail', 'Jumlah', 'Nilai'],
          ...rooms.map((room) => ['Sesi', room.title, `Kode ${room.code}`, room.status, room.className]),
          ...reports.classReports.flatMap((classItem) => classItem.report.perBloom.map((item) => [
            'Analisis Bloom',
            classItem.name,
            item.bloom,
            `${item.jumlahJawaban} jawaban`,
            `${item.persenBenar}% benar`,
          ])),
        ]
      : [
      ['Jenis', 'Nama atau kode', 'Detail', 'Jumlah', 'Nilai'],
      ...(reports.completedRooms || []).map((room) => [
        'Sesi selesai',
        room.code,
        new Date(`${room.createdAt}Z`).toLocaleDateString('id-ID'),
        `${room.studentCount} murid`,
        `${room.highestScore} poin`,
      ]),
      ...(reports.classPerformance || []).map((classItem) => [
        'Kelas',
        classItem.name,
        `Kode ${classItem.classCode}`,
        `${classItem.studentsPlayed}/${classItem.studentCount} murid bermain`,
        `${classItem.averageScore} rata-rata poin`,
      ]),
      ...(reports.studentPerformance || []).map((student) => [
        'Murid',
        student.studentName,
        student.className,
        `${student.completedSessions} sesi`,
        `${student.totalPoints} total poin`,
      ]),
      ...(reports.questionAnalytics || []).map((question) => [
        'Analisis soal',
        question.question,
        `${question.subject} · ${question.chapter}`,
        `${question.attempts} giliran`,
        `${question.accuracyPercent}% benar`,
      ]),
        ]
    const csvCell = (value) => {
      const text = String(value ?? '')
      const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text
      return `"${safeText.replace(/"/g, '""')}"`
    }
    const csv = `\uFEFF${records.map((record) => record.map(csvCell).join(',')).join('\r\n')}`
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `laporan-asalink-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNotice('Laporan berhasil diekspor ke CSV.')
    setError('')
  }

  const myRooms = previewMode
    ? rooms.filter((room) => room.ownedByMe && !room.finished)
    : rooms.filter((room) => room.status !== 'selesai')
  const recentQuestions = questions.slice(0, 4)
  const selectedNavigation = activeView === 'createSession' ? 'sessions' : activeView

  return (
    <div className="teacher-dashboard">
      <TeacherSidebar
        selectedItem={selectedNavigation}
        questionCount={questionSummary.total}
        onNavigate={navigateToView}
      />

      <div className="teacher-content">
        <header className="teacher-topbar">
          <div className="teacher-breadcrumb"><span>GameEdu</span><b>/</b><strong>{questionFormOpen ? editingQuestion ? 'Edit Soal' : pageTitles.questionForm : pageTitles[activeView]}</strong></div>
          <div className="teacher-topbar-actions">
            <span className="teacher-role-pill"><span /> Guru · {previewMode ? 'Pratinjau' : 'Terhubung'}</span>
            <button type="button" className="teacher-logout" onClick={logout} disabled={logoutBusy}>
              {logoutBusy ? 'Keluar...' : 'Keluar'}
            </button>
          </div>
        </header>

        <main className="teacher-main">
          {(error || notice) && (
            <div className={`teacher-alert${error ? ' is-error' : ' is-success'}`} role={error ? 'alert' : 'status'}>
              <span>{error || notice}</span>
              <button type="button" aria-label="Tutup notifikasi" onClick={() => { setError(''); setNotice('') }}>×</button>
            </div>
          )}
          {pageLoading && <div className="teacher-loading">Memuat data dashboard...</div>}
          {questionFormOpen && !pageLoading && (
            <QuestionForm
              inline
              form={questionForm}
              isEditing={Boolean(editingQuestion)}
              isSaving={savingQuestion}
              onChange={setQuestionForm}
              onOptionChange={updateOption}
              onClose={closeQuestionForm}
              onSubmit={saveQuestion}
            />
          )}
          {!questionFormOpen && !pageLoading && activeView === 'overview' && (
            <OverviewPage
              user={user}
              questionSummary={questionSummary}
              recentQuestions={recentQuestions}
              activeRooms={myRooms}
              classes={classes}
              reports={reports}
              liveApi={!previewMode}
              onNavigate={navigateToView}
              onAddQuestion={() => showQuestionForm()}
              onStartSession={openSessionSetup}
              onOpenSession={openSession}
              onCopyRoomCode={copyRoomCode}
            />
          )}
          {!questionFormOpen && !pageLoading && activeView === 'questions' && (
            <QuestionsPage
              questions={questions}
              onAdd={() => showQuestionForm()}
              onEdit={showQuestionForm}
              onDelete={deleteQuestion}
            />
          )}
          {!questionFormOpen && !pageLoading && activeView === 'sessions' && (
            <SessionsPage rooms={rooms} onCreate={openSessionSetup} onOpen={openSession} canOpen />
          )}
          {!questionFormOpen && !pageLoading && activeView === 'createSession' && (
            <SessionSetupPage
              questions={questions}
              quizzes={quizzes}
              classes={classes}
              selectedGame={selectedGame}
              liveApi={!previewMode}
              onSelectGame={setSelectedGame}
              onCreate={startSession}
              onAddQuestion={() => showQuestionForm()}
              onCancel={() => navigateToView('sessions')}
            />
          )}
          {!questionFormOpen && !pageLoading && activeView === 'classes' && (
            <ClassesPage
              classes={classes}
              className={className}
              setClassName={setClassName}
              classYear={classYear}
              setClassYear={setClassYear}
              liveApi={!previewMode}
              saving={savingClass}
              onCreate={createClass}
            />
          )}
          {!questionFormOpen && !pageLoading && activeView === 'reports' && (
            <ReportsPage reports={reports} onExport={exportReports} />
          )}
          {!questionFormOpen && !pageLoading && activeView === 'settings' && <SettingsPage user={user} />}
        </main>
      </div>
    </div>
  )
}

function OverviewPage({
  user,
  questionSummary,
  recentQuestions,
  activeRooms,
  classes,
  reports,
  liveApi,
  onNavigate,
  onAddQuestion,
  onStartSession,
  onOpenSession,
  onCopyRoomCode,
}) {
  const studentCount = classes.reduce((total, classItem) => total + classItem.studentCount, 0)
  const recentResults = reports?.completedRooms?.slice(0, 3) || []
  const largestClasses = [...classes]
    .sort((first, second) => second.studentCount - first.studentCount)
    .slice(0, 3)

  return (
    <>
      <div className="teacher-home-grid">
        <div className="teacher-home-main">
          <div className="teacher-home-hero">
            <div className="teacher-home-hero-copy">
              <span className="teacher-card-kicker">HALO, {user.name.split(' ')[0].toUpperCase()}!</span>
              <h1>Ubah bab jadi<br />arena kelas</h1>
              <button type="button" className="teacher-home-cta" onClick={onStartSession}>
                Buat sesi game <span aria-hidden="true">→</span>
              </button>
            </div>
            <div className="teacher-quiz-art" aria-hidden="true">
              <span className="quiz-tile tile-a">A</span><span className="quiz-tile tile-star">★</span>
              <span className="quiz-tile tile-b">B</span><span className="quiz-tile tile-c">C</span>
              <span className="quiz-tile tile-d">D</span><span className="quiz-tile tile-empty" />
              <span className="quiz-tile tile-pink" /><span className="quiz-tile tile-empty second" />
            </div>
          </div>

          <section className="teacher-stat-grid" aria-label="Ringkasan aktivitas mengajar">
            <StatCard label="Kelas" value={classes.length} detail="Kelas yang kamu kelola" icon="▦" tone="blue" />
            <StatCard label="Murid" value={studentCount} detail={`Terdaftar di ${classes.length} kelas`} icon="♙" tone="green" />
            <StatCard label="Sesi aktif" value={activeRooms.filter((room) => room.status ? room.status === 'berlangsung' : true).length} detail="Sedang berlangsung" icon="◉" tone="orange" />
            <StatCard label="Soal siap" value={questionSummary.reviewed} detail={`Dari ${questionSummary.total} soal tersimpan`} icon="✓" tone="blue" />
          </section>

          <section className="teacher-game-library">
            <GameCard
              initials="SC"
              name="Speed Clash"
              description="Adu cepat menjawab benar. Cocok untuk pemanasan dan review!"
              tone="orange"
              action="Pakai"
              onClick={() => onStartSession('speed_clash')}
            />
            <GameCard
              initials="TG"
              name="Territory Grid"
              description="Rebut petak pada papan 5×5 dengan menjawab soal secara bergiliran."
              tone="blue"
              action="Pakai"
              onClick={() => onStartSession('territory_grid')}
            />
          </section>

          <section className="teacher-recent-panel">
            <div className="teacher-section-title">
              <div><span className="teacher-eyebrow">BANK SOAL</span><h2>Soal terbaru</h2></div>
              <button type="button" className="teacher-text-button" onClick={() => onNavigate('questions')}>Lihat semua <span>→</span></button>
            </div>
            {recentQuestions.length === 0 ? (
              <div className="teacher-empty-inline">
                <span className="teacher-empty-icon">▦</span>
                <div><strong>Bank soalmu masih kosong</strong><p>Tambahkan soal pertama untuk digunakan di game.</p></div>
                <button className="teacher-outline-button" type="button" onClick={onAddQuestion}>Tambah soal</button>
              </div>
            ) : (
              <div className="teacher-recent-list">
                {recentQuestions.map((question) => (
                  <article className="teacher-recent-question" key={question.id}>
                    <span className="question-letter">{question.correctOption}</span>
                    <div><strong>{question.prompt}</strong><small>{question.subject} <span>·</span> {question.chapter} <span>·</span> {question.bloomLevel}</small></div>
                    <span className="question-status">{question.reviewStatus}</span>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="teacher-recent-panel">
            <div className="teacher-section-title">
              <div><span className="teacher-eyebrow">HASIL BELAJAR</span><h2>Hasil sesi terbaru</h2></div>
              <button type="button" className="teacher-text-button" onClick={() => onNavigate('reports')}>Buka laporan <span>→</span></button>
            </div>
            {recentResults.length === 0 ? (
              <div className="teacher-empty-inline">
                <span className="teacher-empty-icon">▤</span>
                <div><strong>Belum ada hasil sesi</strong><p>{reports?.source === 'api'
                  ? 'Skor sesi belum tersedia dari API. Analisis jawaban per level Bloom ada di Laporan.'
                  : 'Ringkasan skor dan partisipasi muncul setelah permainan selesai.'}</p></div>
              </div>
            ) : (
              <div className="teacher-result-list">
                {recentResults.map((room) => (
                  <article className="teacher-result-row" key={room.code}>
                    <span className="teacher-result-icon">SC</span>
                    <div><strong>Speed Clash · Kode {room.code}</strong><small>{new Date(`${room.createdAt}Z`).toLocaleDateString('id-ID')}</small></div>
                    <span>{room.studentCount} murid</span>
                    <strong>{room.highestScore} poin</strong>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="teacher-home-rail">
          <section className="teacher-notification-card">
            <div className="teacher-rail-heading"><h2>{liveApi ? 'Sesi saya' : 'Sesi aktif'}</h2><button type="button" onClick={() => onNavigate('sessions')}>Semua sesi</button></div>
            {activeRooms.length > 0 ? (
              activeRooms.slice(0, 3).map((room) => (
                <article className="teacher-active-session-card" key={room.code}>
                  <div className="teacher-active-session-heading">
                    <span className="teacher-active-session-icon">SC</span>
                    <span><strong>{room.title}</strong><small>{room.className
                      ? `${room.className} · ${room.quizTitle}`
                      : `${room.subject} · ${room.chapter}`}</small></span>
                  </div>
                  <div className="teacher-active-session-meta">
                    {room.status
                      ? <span>Status: {room.status}</span>
                      : <>
                          <span>{room.playerCount} murid</span>
                          <span>{room.gameType === 'territory_grid'
                            ? `Petak ${room.boardProgress}/25`
                            : `Soal ${Math.min(room.currentQuestion + 1, room.questionCount)}/${room.questionCount}`}</span>
                        </>}
                  </div>
                  <div className="teacher-active-session-actions">
                    <button type="button" className="teacher-copy-code" onClick={() => onCopyRoomCode(room.code)}>
                      Kode <strong>{room.code}</strong><span aria-hidden="true">▢</span>
                    </button>
                    {!room.status && <button type="button" className="teacher-open-session" onClick={() => onOpenSession(room.code)}>Buka sesi</button>}
                  </div>
                </article>
              ))
            ) : (
              <div className="teacher-side-empty">
                <span>◉</span><p>Belum ada sesi yang berjalan. Buat sesi lalu bagikan kodenya ke murid.</p>
                <button type="button" onClick={onStartSession}>Buat sesi pertama →</button>
              </div>
            )}
          </section>

          <section className="teacher-notification-card">
            <div className="teacher-rail-heading"><h2>Kelas & murid</h2><button type="button" onClick={() => onNavigate('classes')}>Kelola</button></div>
            {largestClasses.length > 0 ? (
              <div className="teacher-overview-class-list">
                {largestClasses.map((classItem) => (
                  <div className="teacher-overview-class" key={classItem.id}>
                    <span className="teacher-overview-class-icon">♙</span>
                    <span><strong>{classItem.name}</strong><small>{classItem.studentCount} murid · Kode {classItem.classCode}</small></span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="teacher-side-empty">
                <span>♙</span><p>Buat kelas untuk membagikan kode undangan kepada murid.</p>
                <button type="button" onClick={() => onNavigate('classes')}>Buat kelas →</button>
              </div>
            )}
          </section>

          <section className="teacher-tip-card">
            <div className="teacher-rail-heading"><h2>Tips hari ini</h2><span>✦</span></div>
            <div className="teacher-tip-feature">
              <span className="teacher-tip-play" aria-hidden="true">▶</span>
              <div><strong>Campur level Bloom</strong><p>Soal HOTS bikin belajar jadi lebih menantang. Coba selipkan soal C4–C6 supaya siswa tetap aktif!</p></div>
            </div>
          </section>

          <section className="teacher-share-card">
            <div className="teacher-rail-heading"><h2>Akses cepat</h2><span>✦</span></div>
            <ShareInvite initials="KL" name="Kelola kelas" message="Buat kelas dan bagikan kode undangan." tone="pink" action="Buka kelas" onClick={() => onNavigate('classes')} />
            <ShareInvite initials="BS" name="Bank soal" message="Tambah, edit, dan susun soal game." tone="mint" action="Buka bank soal" onClick={() => onNavigate('questions')} />
          </section>
        </aside>
      </div>
    </>
  )
}

function GameCard({ initials, name, description, tone, action, disabled = false, onClick }) {
  return (
    <article className="teacher-game-card">
      <span className={`teacher-game-icon ${tone}`}>{initials}</span>
      <div><strong>{name}</strong><small>{description}</small></div>
      <button type="button" onClick={onClick} disabled={disabled}>{action}</button>
    </article>
  )
}

function ShareInvite({ initials, name, message, tone, action, onClick }) {
  return (
    <article className="teacher-share-invite">
      <span className={`teacher-share-avatar ${tone}`}>{initials}</span>
      <div><strong>{name}</strong><small>{message}</small><button type="button" onClick={onClick}>{action}</button></div>
    </article>
  )
}

function StatCard({ label, value, detail, icon, tone }) {
  return (
    <article className="teacher-stat-card">
      <span className={`teacher-stat-icon ${tone}`}>{icon}</span>
      <div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>
    </article>
  )
}

function ClassesPage({
  classes,
  className,
  setClassName,
  classYear,
  setClassYear,
  liveApi,
  saving,
  onCreate,
}) {
  return (
    <>
      <PageHeading
        eyebrow="KOMUNITAS KELAS"
        title="Kelas & Siswa"
        description="Buat kelas, bagikan kode, dan lihat murid yang sudah bergabung."
      />
      <section className="teacher-panel teacher-class-create">
        <div><span className="teacher-eyebrow">BUAT KELAS BARU</span><h2>Mulai kelompok belajar</h2><p>Setiap kelas memiliki kode unik yang dimasukkan murid saat membuat akun.</p></div>
        <form onSubmit={onCreate}>
          <div>
            <label htmlFor="teacher-class-name">Nama kelas
              <input id="teacher-class-name" value={className} onChange={(event) => setClassName(event.target.value)} placeholder="Contoh: Matematika 8A" maxLength={80} required />
            </label>
            {liveApi && <label htmlFor="teacher-class-year">Tahun ajaran
              <input id="teacher-class-year" value={classYear} onChange={(event) => setClassYear(event.target.value)} placeholder="Contoh: 2026/2027" maxLength={20} required />
            </label>}
            <button className="teacher-primary-button" type="submit" disabled={saving}>{saving ? 'Menyimpan...' : '＋ Buat kelas'}</button>
          </div>
        </form>
      </section>
      <section className="teacher-panel">
        <div className="teacher-panel-heading"><div><h2>Kelas saya</h2><p>{classes.length} kelas dibuat</p></div></div>
        {classes.length === 0 ? (
          <div className="teacher-empty-state compact"><span className="teacher-empty-icon">♙</span><h3>Belum ada kelas</h3><p>Buat kelas untuk mendapatkan kode undangan bagi murid.</p></div>
        ) : (
          <div className="teacher-class-list">
            {classes.map((classItem) => (
              <article className="teacher-class-card" key={classItem.id}>
                <div className="teacher-class-card-heading"><span className="teacher-class-icon">♙</span><div><h3>{classItem.name}</h3><p>{classItem.studentCount} murid bergabung</p></div><span className="teacher-class-code">KODE <b>{classItem.classCode}</b></span></div>
                {classItem.students.length === 0 ? (
                  <p className="teacher-no-students">Belum ada murid. Bagikan kode kelas <strong>{classItem.classCode}</strong> saat mereka masuk.</p>
                ) : (
                  <div className="teacher-student-list">
                    {classItem.students.map((student) => <div key={student.id}><span className="teacher-avatar small">{student.name.slice(0, 1).toUpperCase()}</span><strong>{student.name}</strong><small>{student.email || `NIS ${student.nis}`} · Tim {student.team}</small></div>)}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

function ReportsPage({ reports, onExport }) {
  if (reports?.source === 'api') {
    return (
      <>
        <PageHeading
          eyebrow="RINGKASAN AKTIVITAS"
          title="Laporan"
          description="Status sesi dan ketepatan jawaban per level Bloom dari API."
        >
          <button className="teacher-outline-button" type="button" onClick={onExport}>Ekspor CSV <span aria-hidden="true">↓</span></button>
        </PageHeading>
        <section className="teacher-stat-grid report-stats">
          <StatCard label="Sesi selesai" value={reports.summary.completedSessions} detail="Status dari backend" icon="✓" tone="green" />
          <StatCard label="Sesi aktif" value={reports.summary.activeSessions} detail="Sedang berlangsung" icon="◉" tone="blue" />
          <StatCard label="Kelas" value={reports.classReports.length} detail="Kelas dianalisis" icon="♙" tone="orange" />
        </section>
        {reports.classReports.map((classItem) => (
          <section className="teacher-panel" key={classItem.id}>
            <div className="teacher-panel-heading">
              <div><h2>{classItem.name}</h2><p>Kode {classItem.classCode} · {classItem.report.perBloom.reduce((sum, item) => sum + item.jumlahJawaban, 0)} jawaban tercatat</p></div>
            </div>
            {classItem.report.perBloom.length === 0 ? (
              <div className="teacher-empty-state compact"><h3>Belum ada jawaban</h3><p>Analisis per level Bloom muncul setelah murid menjawab soal latihan.</p></div>
            ) : (
              <div className="teacher-report-class-list">
                {classItem.report.perBloom.map((item) => (
                  <article className="teacher-report-class" key={item.bloom}>
                    <div><strong>{item.bloom}</strong><small>{item.jumlahJawaban} jawaban</small></div>
                    <span>Akurasi</span>
                    <strong>{item.persenBenar}%</strong>
                  </article>
                ))}
              </div>
            )}
          </section>
        ))}
        {reports.classReports.length === 0 && (
          <section className="teacher-panel">
            <div className="teacher-empty-state compact"><h3>Belum ada kelas</h3><p>Buat kelas untuk mulai mencatat hasil belajar.</p></div>
          </section>
        )}
      </>
    )
  }

  const summary = reports?.summary || { completedSessions: 0, activeSessions: 0, studentsPlayed: 0 }
  const classPerformance = reports?.classPerformance || []
  const studentPerformance = reports?.studentPerformance || []
  const questionAnalytics = reports?.questionAnalytics || []
  return (
    <>
      <PageHeading
        eyebrow="RINGKASAN AKTIVITAS"
        title="Laporan"
        description="Lihat sesi game yang sudah selesai dan partisipasi murid."
      >
        <button className="teacher-outline-button" type="button" onClick={onExport}>Ekspor CSV <span aria-hidden="true">↓</span></button>
      </PageHeading>
      <section className="teacher-stat-grid report-stats">
        <StatCard label="Sesi selesai" value={summary.completedSessions} detail="Sesi game tuntas" icon="✓" tone="green" />
        <StatCard label="Sesi aktif" value={summary.activeSessions} detail="Sedang berlangsung" icon="◉" tone="blue" />
        <StatCard label="Partisipasi murid" value={summary.studentsPlayed} detail="Total keikutsertaan" icon="♙" tone="orange" />
      </section>
      <section className="teacher-panel">
        <div className="teacher-panel-heading"><div><h2>Ringkasan kelas</h2><p>Partisipasi murid pada sesi yang sudah selesai.</p></div></div>
        {classPerformance.length === 0 ? (
          <div className="teacher-empty-state compact"><span className="teacher-empty-icon">♙</span><h3>Belum ada data kelas</h3><p>Buat kelas dan jalankan sesi game untuk melihat ringkasannya.</p></div>
        ) : (
          <div className="teacher-report-class-list">
            {classPerformance.map((classItem) => (
              <article className="teacher-report-class" key={classItem.id}>
                <div><strong>{classItem.name}</strong><small>Kode {classItem.classCode} · {classItem.studentsPlayed}/{classItem.studentCount} murid pernah bermain</small></div>
                <span>{classItem.participations} partisipasi</span>
                <strong>{classItem.averageScore} rata-rata poin</strong>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="teacher-panel">
        <div className="teacher-panel-heading"><div><h2>Perkembangan murid</h2><p>Skor dan jumlah sesi selesai pada arena yang kamu buat.</p></div></div>
        {studentPerformance.length === 0 ? (
          <div className="teacher-empty-state compact"><span className="teacher-empty-icon">♙</span><h3>Belum ada murid</h3><p>Murid yang bergabung ke kelasmu akan muncul di sini.</p></div>
        ) : (
          <div className="teacher-report-student-list">
            {studentPerformance.map((student, index) => (
              <article className="teacher-report-student" key={student.studentId}>
                <span className="teacher-report-rank">{index + 1}</span>
                <div><strong>{student.studentName}</strong><small>{student.className} · {student.completedSessions} sesi selesai</small></div>
                <span>{student.totalPoints} total poin</span>
                <strong>Terbaik {student.bestScore}</strong>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="teacher-panel">
        <div className="teacher-panel-heading"><div><h2>Analisis soal</h2><p>Soal dengan akurasi terendah ditampilkan lebih dulu.</p></div></div>
        {questionAnalytics.length === 0 ? (
          <div className="teacher-empty-state compact"><span className="teacher-empty-icon">▦</span><h3>Belum ada jawaban untuk dianalisis</h3><p>Analisis muncul setelah murid menjawab soal di sesi game.</p></div>
        ) : (
          <div className="teacher-question-analytics">
            {questionAnalytics.map((question, index) => (
              <article className="teacher-question-insight" key={`${question.subject}-${question.chapter}-${question.question}`}>
                <span className="teacher-insight-rank">{String(index + 1).padStart(2, '0')}</span>
                <div className="teacher-insight-copy">
                  <strong>{question.question}</strong>
                  <small>{question.subject} · {question.chapter} · {question.correctCount} benar · {question.incorrectCount} salah · {question.skippedCount} dilewati</small>
                  <div className="teacher-insight-progress" role="progressbar" aria-label={`Akurasi jawaban ${question.accuracyPercent}%`} aria-valuenow={question.accuracyPercent} aria-valuemin="0" aria-valuemax="100">
                    <span style={{ width: `${question.accuracyPercent}%` }} />
                  </div>
                </div>
                <strong className="teacher-insight-percent">{question.accuracyPercent}%</strong>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="teacher-panel">
        <div className="teacher-panel-heading"><div><h2>Riwayat sesi selesai</h2><p>Skor tertinggi dan jumlah murid di setiap sesi.</p></div></div>
        {!reports?.completedRooms?.length ? (
          <div className="teacher-empty-state compact"><span className="teacher-empty-icon">▤</span><h3>Belum ada laporan</h3><p>Laporan akan muncul setelah sesi game selesai.</p></div>
        ) : (
          <div className="teacher-report-list">
            {reports.completedRooms.map((room) => (
              <article className="teacher-report-row" key={room.code}>
                <span className="teacher-session-game">{room.gameType === 'territory_grid' ? 'TG' : 'SC'}</span>
                <div><strong>{room.gameType === 'territory_grid' ? 'Territory Grid' : 'Speed Clash'}</strong><small>Kode {room.code} <span>·</span> {new Date(`${room.createdAt}Z`).toLocaleDateString('id-ID')}</small></div>
                <span>{room.studentCount} murid</span><strong>{room.highestScore} poin</strong>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

function SettingsPage({ user }) {
  return (
    <>
      <PageHeading
        eyebrow="AKUN PENGAJAR"
        title="Pengaturan"
        description="Informasi akun guru yang sedang digunakan."
      />
      <section className="teacher-panel teacher-settings-panel">
        <span className="teacher-avatar large">{user.name.slice(0, 1).toUpperCase()}</span>
        <div><span className="teacher-eyebrow">PROFIL GURU</span><h2>{user.name}</h2><p>{user.email}</p></div>
        <dl><div><dt>Peran</dt><dd>Guru</dd></div><div><dt>Sekolah</dt><dd>{user.school || 'Belum diisi'}</dd></div></dl>
        <p className="teacher-settings-note">Pengubahan profil belum tersedia. Informasi ini berasal dari data pendaftaran akun.</p>
      </section>
    </>
  )
}
