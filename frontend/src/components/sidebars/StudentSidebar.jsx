import BrandMark from '../BrandMark.jsx'
import { studentNavigation } from '../../features/arena/studentNavigation.js'
import './StudentSidebar.css'

export default function StudentSidebar({ user, activeItem, onNavigate }) {
  return (
    <aside className="student-sidebar">
      <a
        className="student-brand"
        href="#student-home"
        onClick={(event) => {
          event.preventDefault()
          onNavigate('dashboard')
        }}
      >
        <BrandMark />
        <span>GameEdu</span>
      </a>
      <span className="student-nav-label">MENU UTAMA</span>
      <nav className="student-nav" aria-label="Navigasi murid">
        {studentNavigation.map((item) => (
          <button
            className={`student-nav-link${activeItem === item.id ? ' is-active' : ''}`}
            key={item.id}
            type="button"
            aria-current={activeItem === item.id ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <span aria-hidden="true">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>
      <div className="student-sidebar-bottom">
        <div className="student-class-card">
          <span aria-hidden="true">✎</span>
          <div><small>Kode kelas</small><strong>{user.classCode || 'Belum bergabung'}</strong></div>
        </div>
        <div className="student-profile">
          <span className="student-avatar">{user.name.slice(0, 1).toUpperCase()}</span>
          <span className="student-profile-info"><strong>{user.name}</strong><small>Murid</small></span>
        </div>
      </div>
    </aside>
  )
}
