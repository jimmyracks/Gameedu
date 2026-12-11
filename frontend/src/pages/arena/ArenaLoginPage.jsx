import { useOutletContext } from 'react-router-dom'
import ArenaDashboard from '../../features/arena/ArenaDashboard.jsx'

export default function ArenaLoginPage() {
  const { user, onLogout } = useOutletContext()
  return <ArenaDashboard user={user} onLogout={onLogout} />
}
