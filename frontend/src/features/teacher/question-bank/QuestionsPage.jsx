import { useState } from 'react'
import PageHeading from '../components/PageHeading.jsx'

export default function QuestionsPage({ questions, onAdd, onEdit, onDelete }) {
  const [search, setSearch] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [chapterFilter, setChapterFilter] = useState('')
  const [difficultyFilter, setDifficultyFilter] = useState('')
  const [bloomFilter, setBloomFilter] = useState('')
  const subjects = [...new Set(questions.map((question) => question.subject))].sort()
  const chapters = [...new Set(questions.map((question) => question.chapter))].sort()
  const filteredQuestions = questions.filter((question) => {
    const searchValue = search.trim().toLocaleLowerCase()
    return (!searchValue || question.prompt.toLocaleLowerCase().includes(searchValue))
      && (!subjectFilter || question.subject === subjectFilter)
      && (!chapterFilter || question.chapter === chapterFilter)
      && (!difficultyFilter || question.difficulty === difficultyFilter)
      && (!bloomFilter || question.bloomLevel === bloomFilter)
  })

  return (
    <>
      <PageHeading
        eyebrow="MATERI PEMBELAJARAN"
        title="Bank Soal"
        description="Susun dan kelola soal yang akan digunakan untuk aktivitas belajar."
      >
        <button className="teacher-primary-button" type="button" onClick={onAdd}><span>＋</span> Tambah soal</button>
      </PageHeading>
      <section className="teacher-panel">
        <div className="teacher-panel-heading">
          <div><h2>Semua soal</h2><p>{filteredQuestions.length} dari {questions.length} soal</p></div>
          <span className="teacher-filter-label">Filter bank soal</span>
        </div>
        <div className="teacher-question-filters">
          <label className="teacher-question-search" htmlFor="teacher-question-search">
            <span aria-hidden="true">⌕</span>
            <input id="teacher-question-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari isi pertanyaan..." />
          </label>
          <label><span className="sr-only">Mata pelajaran</span><select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)}><option value="">Semua mapel</option>{subjects.map((subject) => <option key={subject}>{subject}</option>)}</select></label>
          <label><span className="sr-only">Bab</span><select value={chapterFilter} onChange={(event) => setChapterFilter(event.target.value)}><option value="">Semua bab</option>{chapters.map((chapter) => <option key={chapter}>{chapter}</option>)}</select></label>
          <label><span className="sr-only">Kesulitan</span><select value={difficultyFilter} onChange={(event) => setDifficultyFilter(event.target.value)}><option value="">Semua tingkat</option><option>Mudah</option><option>Sedang</option><option>Sulit</option></select></label>
          <label><span className="sr-only">Level kognitif</span><select value={bloomFilter} onChange={(event) => setBloomFilter(event.target.value)}><option value="">Semua level</option>{['C1', 'C2', 'C3', 'C4', 'C5', 'C6'].map((level) => <option key={level}>{level}</option>)}</select></label>
        </div>
        {questions.length === 0 ? (
          <div className="teacher-empty-state">
            <span className="teacher-empty-icon">▦</span>
            <h3>Belum ada soal</h3>
            <p>Tambahkan soal pilihan ganda pertama untuk mulai membangun bank soalmu.</p>
            <button className="teacher-primary-button" type="button" onClick={onAdd}><span>＋</span> Tambah soal</button>
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="teacher-empty-state compact">
            <h3>Tidak ada soal yang cocok</h3>
            <p>Coba ubah kata pencarian atau filter yang dipilih.</p>
            <button type="button" className="teacher-outline-button" onClick={() => {
              setSearch('')
              setSubjectFilter('')
              setChapterFilter('')
              setDifficultyFilter('')
              setBloomFilter('')
            }}>Hapus filter</button>
          </div>
        ) : (
          <div className="teacher-question-list">
            {filteredQuestions.map((question, index) => (
              <article className="teacher-question-card" key={question.id}>
                <span className="teacher-question-number">{String(index + 1).padStart(2, '0')}</span>
                <div className="teacher-question-copy">
                  <div className="teacher-question-tags">
                    <span>{question.subject}</span><span>{question.chapter}</span><span>{question.bloomLevel}</span><span>{question.difficulty}</span>
                  </div>
                  <h3>{question.prompt}</h3>
                  <p>{question.options.map((option) => `${option.id}. ${option.text}`).join('  ·  ')}</p>
                  <small>{question.durationSeconds} detik <span>·</span> Jawaban benar: {question.correctOption} <span>·</span> {question.reviewStatus}</small>
                </div>
                <div className="teacher-question-actions">
                  <button type="button" onClick={() => onEdit(question)}>Edit</button>
                  <button className="danger" type="button" onClick={() => onDelete(question)}>Hapus</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
