import { useNavigate, useOutletContext } from 'react-router-dom'
import ArenaDashboard from '../../features/arena/ArenaDashboard.jsx'

export default function ArenaGamePage() {
  const { user, onLogout } = useOutletContext()
  const navigate = useNavigate()
  const exitPath = user.role === 'Guru' ? '/guru/sesi' : '/arena/beranda'

  return (
    <ArenaDashboard
      user={user}
      onLogout={onLogout}
      onExit={() => navigate(exitPath)}
    />
  )
}
