export default function QuestionForm({
  form,
  isEditing,
  isSaving,
  onChange,
  onOptionChange,
  onClose,
  onSubmit,
  inline = false,
}) {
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
