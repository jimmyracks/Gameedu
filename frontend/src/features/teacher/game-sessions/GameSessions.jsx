import { useState } from 'react'
import PageHeading from '../components/PageHeading.jsx'

export function SessionsPage({ rooms, onCreate, onOpen }) {
  return (
    <>
      <PageHeading
        eyebrow="BELAJAR BERSAMA"
        title="Sesi Game"
        description="Buat arena baru dan bagikan kode sesi kepada murid di kelas."
      >
        <button className="teacher-primary-button" type="button" onClick={onCreate}><span>＋</span> Buat sesi game</button>
      </PageHeading>
      <section className="teacher-panel">
        <div className="teacher-panel-heading">
          <div><h2>Sesi yang sedang berlangsung</h2><p>Buka kembali arena aktif untuk melanjutkan permainan.</p></div>
          <span className="teacher-session-count"><i /> {rooms.length} aktif</span>
        </div>
        {rooms.length === 0 ? (
          <div className="teacher-empty-state">
            <span className="teacher-empty-icon">◉</span>
            <h3>Belum ada sesi aktif</h3>
            <p>Mulai sesi game, lalu bagikan kode enam digit ke muridmu.</p>
            <button className="teacher-primary-button" type="button" onClick={onCreate}><span>＋</span> Buat sesi pertama</button>
          </div>
        ) : (
          <div className="teacher-session-list">
            {rooms.map((room) => (
              <article className="teacher-session-card" key={room.code}>
                <span className="teacher-session-game">{room.gameType === 'territory_grid' ? 'TG' : 'SC'}</span>
                <div><strong>{room.title}</strong><small>{room.playerCount} murid sudah bergabung <span>·</span> {room.gameType === 'territory_grid'
                  ? `Petak ${room.boardProgress}/25`
                  : `Soal ${Math.min(room.currentQuestion + 1, room.questionCount)} dari ${room.questionCount}`}</small></div>
                <span className="teacher-session-code">Kode <b>{room.code}</b></span>
                <button className="teacher-outline-button" type="button" onClick={() => onOpen(room.code)}>Buka sesi</button>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

export function SessionSetupPage({ questions, selectedGame, onSelectGame, onCreate, onAddQuestion, onCancel }) {
  const approvedQuestions = questions.filter((question) => question.reviewStatus === 'Disetujui')
  const subjects = [...new Set(approvedQuestions.map((question) => question.subject))]
  const [selectedSubject, setSelectedSubject] = useState(subjects[0] || 'Matematika')
  const [selectedChapter, setSelectedChapter] = useState('')
  const chapters = [...new Set(
    approvedQuestions
      .filter((question) => question.subject === selectedSubject)
      .map((question) => question.chapter),
  )]
  const matchingQuestions = approvedQuestions.filter((question) => (
    question.subject === selectedSubject
    && (!selectedChapter || question.chapter === selectedChapter)
  ))
  const questionLimit = approvedQuestions.length ? matchingQuestions.length : 3
  const [questionCount, setQuestionCount] = useState(Math.min(3, questionLimit))
  const numericQuestionCount = questionCount === '' ? 0 : Number(questionCount)
  const selectedQuestionCount = Number.isInteger(numericQuestionCount) && numericQuestionCount > 0
    ? Math.min(numericQuestionCount, questionLimit)
    : 0
  const isTerritoryGrid = selectedGame === 'territory_grid'

  function createConfiguredSession() {
    onCreate({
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
            </div>
            <div className="teacher-setup-question-tools">
              <p className="teacher-setup-question-help">
                {approvedQuestions.length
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
                <span className="teacher-template-badge">SIAP DIMAINKAN</span>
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
                <span className="teacher-template-badge">SIAP DIMAINKAN</span>
                <span className="teacher-game-icon blue">TG</span>
                <h3>Territory Grid</h3>
                <p>Setiap murid bergiliran memilih petak dan menjawab soal.</p>
                <small>Individu · Papan 5×5</small>
              </button>
            </div>
          </div>
          <div className="teacher-setup-step">
            <div className="teacher-setup-step-title"><span>3</span><div><h2>Mode permainan</h2><p>{isTerritoryGrid ? 'Giliran berpindah setelah murid menjawab atau guru melewati giliran.' : 'Semua murid menjawab setiap soal sebelum guru melanjutkan.'}</p></div></div>
            <div className="teacher-mode-options">
              <span className="teacher-mode-option selected">{isTerritoryGrid ? 'Individu · bergiliran' : 'Latihan · semua murid bermain'}</span>
              {isTerritoryGrid && <span className="teacher-mode-option">Mayoritas petak menang saat papan penuh</span>}
            </div>
          </div>
          <div className="teacher-setup-summary">
            Siap: {isTerritoryGrid ? 'Territory Grid · papan 5×5' : 'Speed Clash · mode latihan'}
            <span>·</span> {selectedSubject}
            <span>·</span> {selectedChapter || (approvedQuestions.length ? 'Semua bab' : 'Soal bawaan')}
            <span>·</span> {selectedQuestionCount || 'Pilih jumlah'} soal {isTerritoryGrid && 'dipakai bergiliran sampai papan penuh'}
          </div>
          <div className="teacher-setup-actions">
            <button type="button" className="teacher-outline-button" onClick={onCancel}>Batal</button>
            <button
              type="button"
              className="teacher-primary-button"
              onClick={createConfiguredSession}
              disabled={!selectedQuestionCount}
            >
              Buat sesi game <span>→</span>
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
