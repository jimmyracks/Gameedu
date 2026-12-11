import { Outlet } from 'react-router-dom'

export default function GuruLayout({ user, onLogout }) {
  return <Outlet context={{ user, onLogout }} />
}
