import { Outlet } from 'react-router-dom'

export default function ArenaLayout({ user, onLogout }) {
  return <Outlet context={{ user, onLogout }} />
}
