import { useOutletContext } from 'react-router-dom'
import TeacherDashboard from '../../features/teacher/TeacherDashboard.jsx'

export default function GuruDashboardPage() {
  const { user, onLogout } = useOutletContext()
  return <TeacherDashboard user={user} onLogout={onLogout} />
}
