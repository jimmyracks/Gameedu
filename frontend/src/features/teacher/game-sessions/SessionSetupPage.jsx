import { useState } from 'react'
import PageHeading from '../components/PageHeading.jsx'

export default function SessionSetupPage({
  questions,
  quizzes = [],
  classes = [],
  selectedGame,
  liveApi = false,
  onSelectGame,
  onCreate,
  onAddQuestion,
  onCancel,
}) {
  const approvedQuestions = questions.filter((question) => question.reviewStatus === 'Disetujui')
  const availableQuizzes = quizzes.filter((quiz) => quiz.status === 'siap' && quiz.questions.length > 0)
  const [quizSelection, setQuizSelection] = useState(availableQuizzes[0]?.id || '')
  const [classSelection, setClassSelection] = useState(classes[0]?.id || '')
  const selectedQuizId = availableQuizzes.some((quiz) => quiz.id === quizSelection)
    ? quizSelection
    : availableQuizzes[0]?.id || ''
  const selectedClassId = classes.some((classItem) => classItem.id === classSelection)
    ? classSelection
    : classes[0]?.id || ''
  const selectedQuiz = availableQuizzes.find((quiz) => quiz.id === selectedQuizId)
  const setupQuestions = liveApi
    ? approvedQuestions.filter((question) => question.quizId === selectedQuizId)
    : approvedQuestions
  const subjects = [...new Set(setupQuestions.map((question) => question.subject))]
  const [selectedSubject, setSelectedSubject] = useState(selectedQuiz?.subject || subjects[0] || 'Matematika')
  const [selectedChapter, setSelectedChapter] = useState('')
  const activeSubject = liveApi ? selectedQuiz?.subject || '' : selectedSubject
  const chapters = [...new Set(
    setupQuestions
      .filter((question) => question.subject === activeSubject)
      .map((question) => question.chapter),
  )]
  const matchingQuestions = setupQuestions.filter((question) => (
    question.subject === activeSubject
    && (!selectedChapter || question.chapter === selectedChapter)
  ))
  const questionLimit = setupQuestions.length ? matchingQuestions.length : liveApi ? 0 : 3
  const [questionCount, setQuestionCount] = useState(Math.min(3, questionLimit))
  const numericQuestionCount = questionCount === '' ? 0 : Number(questionCount)
  const selectedQuestionCount = Number.isInteger(numericQuestionCount) && numericQuestionCount > 0
    ? Math.min(numericQuestionCount, questionLimit)
    : 0
  const isTerritoryGrid = selectedGame === 'territory_grid'

  function createConfiguredSession() {
    onCreate(liveApi
      ? { quizId: selectedQuizId, classId: selectedClassId }
      : {
          subject: selectedSubject,
          chapter: selectedChapter,
          questionCount: selectedQuestionCount,
        })
  }

  return (
    <>
      <button className="teacher-back-link" type="button" onClick={onCancel}>← Kembali ke sesi game</button>
      <PageHeading
        eyebrow="SIAPKAN PERMAINAN"
        title="Buat sesi game"
        description="Pilih materi dan mode bermain, lalu bagikan kode sesi kepada murid."
      />
      <div className="teacher-setup-layout">
        <section className="teacher-setup-main">
          <div className="teacher-setup-step">
            <div className="teacher-setup-step-title"><span>1</span><div><h2>Atur materi & jumlah soal</h2><p>Pilih soal yang sudah disetujui dari bank soalmu.</p></div></div>
            <div className="teacher-setup-fields">
              {liveApi ? (
                <>
                  <label>
                    <small>Kuis</small>
                    <select
                      value={selectedQuizId}
                      onChange={(event) => {
                        setQuizSelection(event.target.value)
                        setSelectedChapter('')
                      }}
                      required
                    >
                      {availableQuizzes.map((quiz) => <option key={quiz.id} value={quiz.id}>{quiz.title}</option>)}
                    </select>
                  </label>
                  <label>
                    <small>Kelas</small>
                    <select value={selectedClassId} onChange={(event) => setClassSelection(event.target.value)} required>
                      {classes.map((classItem) => <option key={classItem.id} value={classItem.id}>{classItem.name} · {classItem.classCode}</option>)}
                    </select>
                  </label>
                  <label><small>Jumlah soal</small><span>{matchingQuestions.length} soal di kuis</span></label>
                </>
              ) : (
                <>
                  <label>
                    <small>Mapel</small>
                    <select
                      value={selectedSubject}
                      onChange={(event) => {
                        setSelectedSubject(event.target.value)
                        setSelectedChapter('')
                      }}
                    >
                      {(subjects.length ? subjects : ['Matematika']).map((subject) => (
                        <option key={subject} value={subject}>{subject}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <small>Bab / materi</small>
                    <select value={selectedChapter} onChange={(event) => setSelectedChapter(event.target.value)}>
                      <option value="">{approvedQuestions.length ? 'Semua bab' : 'Soal bawaan Speed Clash'}</option>
                      {chapters.map((chapter) => <option key={chapter} value={chapter}>{chapter}</option>)}
                    </select>
                  </label>
                  <label>
                    <small>Jumlah soal</small>
                    <input
                      aria-label="Jumlah soal"
                      type="number"
                      min="1"
                      max={questionLimit}
                      value={selectedQuestionCount || ''}
                      disabled={!questionLimit}
                      onChange={(event) => setQuestionCount(event.target.value)}
                    />
                  </label>
                </>
              )}
            </div>
            <div className="teacher-setup-question-tools">
              <p className="teacher-setup-question-help">
                {liveApi && !classes.length
                  ? 'Buat kelas terlebih dahulu sebelum membuat sesi.'
                  : liveApi && !availableQuizzes.length
                    ? 'Tambahkan soal ke kuis berstatus siap terlebih dahulu.'
                    : approvedQuestions.length
                      ? `${matchingQuestions.length} soal tersedia untuk pilihan materi ini.`
                      : 'Belum ada soal disetujui; kamu bisa buat soal sendiri atau pakai soal bawaan.'}
              </p>
              <button type="button" className="teacher-setup-add-question" onClick={onAddQuestion}>
                + Buat soal sendiri
              </button>
            </div>
          </div>
          <div className="teacher-setup-step">
            <div className="teacher-setup-step-title"><span>2</span><div><h2>Pilih template game</h2><p>Pilih cara belajar yang paling cocok untuk kelasmu.</p></div></div>
            <div className="teacher-template-grid">
              <button
                className={`teacher-template-card${!isTerritoryGrid ? ' selected' : ''}`}
                type="button"
                aria-pressed={!isTerritoryGrid}
                onClick={() => onSelectGame('speed_clash')}
              >
                <span className="teacher-template-badge">{liveApi ? 'SIMPAN SEBAGAI DRAF' : 'SIAP DIMAINKAN'}</span>
                <span className="teacher-game-icon orange">SC</span>
                <h3>Speed Clash</h3>
                <p>Jawab cepat dan kumpulkan poin sebanyak-banyaknya.</p>
                <small>1–30 murid · Individu</small>
              </button>
              <button
                className={`teacher-template-card${isTerritoryGrid ? ' selected' : ''}`}
                type="button"
                aria-pressed={isTerritoryGrid}
                onClick={() => onSelectGame('territory_grid')}
              >
                <span className="teacher-template-badge">{liveApi ? 'SIMPAN SEBAGAI DRAF' : 'SIAP DIMAINKAN'}</span>
                <span className="teacher-game-icon blue">TG</span>
                <h3>Territory Grid</h3>
                <p>Setiap murid bergiliran memilih petak dan menjawab soal.</p>
                <small>Individu · Papan 5×5</small>
              </button>
            </div>
          </div>
          <div className="teacher-setup-step">
            <div className="teacher-setup-step-title"><span>3</span><div><h2>Mode permainan</h2><p>{liveApi ? 'Sesi dibuat sebagai draf. Buka sesi untuk menunggu murid, lalu guru memulai permainan.' : isTerritoryGrid ? 'Giliran berpindah setelah murid menjawab atau guru melewati giliran.' : 'Semua murid menjawab setiap soal sebelum guru melanjutkan.'}</p></div></div>
            <div className="teacher-mode-options">
              <span className="teacher-mode-option selected">{isTerritoryGrid ? 'Individu · bergiliran' : 'Latihan · semua murid bermain'}</span>
              {isTerritoryGrid && <span className="teacher-mode-option">Mayoritas petak menang saat papan penuh</span>}
            </div>
          </div>
          <div className="teacher-setup-summary">
            {liveApi
              ? `Draf ${isTerritoryGrid ? 'Territory Grid' : 'Speed Clash'} · ${selectedQuiz?.title || 'Pilih kuis'} · ${classes.find((classItem) => classItem.id === selectedClassId)?.name || 'Pilih kelas'}`
              : <>Siap: {isTerritoryGrid ? 'Territory Grid · papan 5×5' : 'Speed Clash · mode latihan'}
                  <span>·</span> {selectedSubject}
                  <span>·</span> {selectedChapter || (approvedQuestions.length ? 'Semua bab' : 'Soal bawaan')}
                  <span>·</span> {selectedQuestionCount || 'Pilih jumlah'} soal {isTerritoryGrid && 'dipakai bergiliran sampai papan penuh'}</>}
          </div>
          <div className="teacher-setup-actions">
            <button type="button" className="teacher-outline-button" onClick={onCancel}>Batal</button>
            <button
              type="button"
              className="teacher-primary-button"
              onClick={createConfiguredSession}
              disabled={liveApi
                ? !selectedQuizId || !selectedClassId || !matchingQuestions.length
                : !selectedQuestionCount}
            >
              {liveApi ? 'Simpan draf sesi' : 'Buat sesi game'} <span>→</span>
            </button>
          </div>
        </section>
        <aside className="teacher-setup-aside">
          <span className="teacher-setup-aside-icon">✦</span>
          <strong>Siap bermain?</strong>
          <p>Bagikan kode sesi yang muncul kepada murid agar mereka bisa bergabung dari perangkat masing-masing.</p>
        </aside>
      </div>
    </>
  )
}
