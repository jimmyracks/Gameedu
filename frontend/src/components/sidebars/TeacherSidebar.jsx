import './TeacherSidebar.css'

const navigation = [
  { id: 'overview', label: 'Beranda' },
  { id: 'questions', label: 'Bank soal' },
  { id: 'sessions', label: 'Sesi game' },
  { id: 'classes', label: 'Kelas & siswa' },
  { id: 'reports', label: 'Laporan' },
  { id: 'settings', label: 'Pengaturan' },
]

const iconContents = {
  overview: <path d="m3.5 10 8.5-7 8.5 7v10.5h-6v-7h-5v7h-6V10Z" />,
  questions: <path d="M5 6h14M5 12h14M5 18h14" />,
  sessions: (
    <>
      <path d="M7.5 8h9a4.5 4.5 0 0 1 4.2 6.1l-.5 1.3a2.5 2.5 0 0 1-3.8 1.1L14 15h-4l-2.4 2.5a2.5 2.5 0 0 1-3.8-1.1l-.5-1.3A4.5 4.5 0 0 1 7.5 8Z" />
      <path d="M8 10.5v3m-1.5-1.5h3m6-.5h.01M18 13h.01" />
    </>
  ),
  classes: (
    <>
      <path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20" />
      <circle cx="9.5" cy="7" r="4" />
      <path d="M17 11a4 4 0 0 0 0-8m4 17v-1.5a4 4 0 0 0-3-3.87" />
    </>
  ),
  reports: <path d="M4 20V11m5 9V5m5 15v-7m5 7V8M2 20h20" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="m19.4 15 .1.1 1.1 1.8-1.7 2.9-2.1-.6a8 8 0 0 1-1.7 1l-.4 2.2h-3.4l-.4-2.2a8 8 0 0 1-1.7-1l-2.1.6-1.7-2.9 1.1-1.8a7 7 0 0 1 0-2l-1.1-1.8 1.7-2.9 2.1.6a8 8 0 0 1 1.7-1l.4-2.2h3.4l.4 2.2a8 8 0 0 1 1.7 1l2.1-.6 1.7 2.9-1.1 1.8a7 7 0 0 1-.1 2Z" />
    </>
  ),
}

function TeacherNavIcon({ id }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {iconContents[id]}
    </svg>
  )
}

export default function TeacherSidebar({ selectedItem, questionCount, onNavigate }) {
  return (
    <aside className="teacher-sidebar">
      <a className="teacher-brand" href="#dashboard" onClick={(event) => {
        event.preventDefault()
        onNavigate('overview')
      }}>
        <span className="teacher-brand-icon" aria-hidden="true">
          <i /><i /><i /><i />
        </span>
        <span className="teacher-brand-wordmark">GameEdu</span>
      </a>
      <nav className="teacher-nav" aria-label="Navigasi guru">
        {navigation.map((item) => (
          <button
            className={`teacher-nav-item${selectedItem === item.id ? ' is-active' : ''}`}
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
          >
            <span className="teacher-nav-icon"><TeacherNavIcon id={item.id} /></span>
            <span>{item.label}</span>
            {item.id === 'questions' && questionCount > 0 && (
              <span className="teacher-nav-count">{questionCount}</span>
            )}
          </button>
        ))}
      </nav>
    </aside>
  )
}
