import { useState } from 'react'
import PageHeading from '../components/PageHeading.jsx'

export function QuestionsPage({ questions, onAdd, onEdit, onDelete }) {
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

export function QuestionForm({ form, isEditing, isSaving, onChange, onOptionChange, onClose, onSubmit, inline = false }) {
  return (
    <div className={inline ? 'teacher-question-page' : 'teacher-modal-backdrop'} role={inline ? undefined : 'presentation'} onMouseDown={(event) => {
      if (!inline && event.target === event.currentTarget && !isSaving) onClose()
    }}>
      <section className={`teacher-question-modal${inline ? ' is-inline' : ''}`} role={inline ? undefined : 'dialog'} aria-modal={inline ? undefined : 'true'} aria-labelledby="question-form-title">
        <button className="teacher-back-link" type="button" onClick={onClose} disabled={isSaving}>← Kembali ke bank soal</button>
        <header className="teacher-modal-header">
          <div><span className="teacher-eyebrow">BANK SOAL</span><h2 id="question-form-title">{isEditing ? 'Edit soal' : 'Tambah soal baru'}</h2><p>Lengkapi detail soal untuk kelasmu.</p></div>
          <button type="button" className="teacher-modal-close" onClick={onClose} aria-label="Tutup form" disabled={isSaving}>×</button>
        </header>
        <form onSubmit={onSubmit}>
          <div className="teacher-form-grid">
            <label>Mata pelajaran
              <input
                value={form.subject}
                onChange={(event) => onChange((current) => ({ ...current, subject: event.target.value }))}
                placeholder="Contoh: Matematika"
                maxLength={80}
                required
                list="teacher-subject-suggestions"
              />
              <datalist id="teacher-subject-suggestions">
                <option value="Matematika" />
                <option value="IPA" />
                <option value="Bahasa Indonesia" />
                <option value="Bahasa Inggris" />
              </datalist>
            </label>
            <label>Bab / materi
              <input value={form.chapter} onChange={(event) => onChange((current) => ({ ...current, chapter: event.target.value }))} placeholder="Contoh: Barisan dan deret" maxLength={120} required />
            </label>
            <label>Jenis soal
              <select value={form.questionType} onChange={(event) => onChange((current) => ({ ...current, questionType: event.target.value }))}>
                <option>Pilihan ganda</option>
              </select>
            </label>
            <label>Level kognitif
              <select value={form.bloomLevel} onChange={(event) => onChange((current) => ({ ...current, bloomLevel: event.target.value }))}>
                <option value="C1">C1 · Mengingat</option><option value="C2">C2 · Memahami</option><option value="C3">C3 · Menerapkan</option><option value="C4">C4 · Menganalisis</option><option value="C5">C5 · Mengevaluasi</option><option value="C6">C6 · Mencipta</option>
              </select>
            </label>
            <label>Tingkat kesulitan
              <select value={form.difficulty} onChange={(event) => onChange((current) => ({ ...current, difficulty: event.target.value }))}>
                <option>Mudah</option><option>Sedang</option><option>Sulit</option>
              </select>
            </label>
            <label>Waktu menjawab (detik)
              <input type="number" min="10" max="120" value={form.durationSeconds} onChange={(event) => onChange((current) => ({ ...current, durationSeconds: event.target.value }))} required />
            </label>
          </div>
          <label className="teacher-form-full">Pertanyaan
            <textarea value={form.prompt} onChange={(event) => onChange((current) => ({ ...current, prompt: event.target.value }))} placeholder="Tulis pertanyaan dengan jelas..." maxLength={2000} rows={3} required />
          </label>
          <fieldset className="teacher-options-fieldset">
            <legend>Pilihan jawaban <span>Pilih jawaban yang benar</span></legend>
            <div className="teacher-option-grid">
              {form.options.map((option, index) => {
                const id = String.fromCharCode(65 + index)
                return (
                  <label className={`teacher-option-input${form.correctOption === id ? ' is-correct' : ''}`} key={id}>
                    <input type="radio" name="correctOption" value={id} checked={form.correctOption === id} onChange={() => onChange((current) => ({ ...current, correctOption: id }))} aria-label={`Tandai pilihan ${id} sebagai jawaban benar`} />
                    <span>{id}</span>
                    <input value={option} onChange={(event) => onOptionChange(index, event.target.value)} placeholder={`Pilihan ${id}`} maxLength={240} required aria-label={`Teks pilihan ${id}`} />
                  </label>
                )
              })}
            </div>
          </fieldset>
          <label className="teacher-form-full">Pembahasan <span className="teacher-optional">(opsional)</span>
            <textarea value={form.explanation} onChange={(event) => onChange((current) => ({ ...current, explanation: event.target.value }))} placeholder="Tambahkan penjelasan jawaban..." maxLength={1000} rows={2} />
          </label>
          <footer className="teacher-modal-actions">
            <button className="teacher-outline-button" type="button" onClick={onClose} disabled={isSaving}>Batal</button>
            <button className="teacher-primary-button" type="submit" disabled={isSaving}>{isSaving ? 'Menyimpan...' : isEditing ? 'Simpan perubahan' : 'Simpan soal'}</button>
          </footer>
        </form>
      </section>
    </div>
  )
}
