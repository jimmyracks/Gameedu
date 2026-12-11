import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import AuthPage from './features/auth/AuthPage.jsx'
import GuruLayout from './layouts/GuruLayout.jsx'
import ArenaLayout from './layouts/ArenaLayout.jsx'
import GuruDashboardPage from './pages/guru/GuruDashboardPage.jsx'
import ArenaLoginPage from './pages/arena/ArenaLoginPage.jsx'
import ArenaBerandaPage from './pages/arena/ArenaBerandaPage.jsx'
import ArenaGamePage from './pages/arena/ArenaGamePage.jsx'
import { apiRequest, isPreviewMode } from './services/api.js'
import { connectRealtime, disconnectRealtime } from './services/socket.js'
import './styles/App.css'

export default function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const [currentUser, setCurrentUser] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [authError, setAuthError] = useState('')
  const [realtimeError, setRealtimeError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest('/api/auth/me')
      .then(({ user }) => {
        if (active) setCurrentUser(user)
      })
      .catch((error) => {
        if (active && error.message !== 'Silakan masuk terlebih dahulu.' && error.status !== 401) {
          setAuthError(error.message)
        }
      })
      .finally(() => {
        if (active) setCheckingSession(false)
      })

    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!currentUser) {
      disconnectRealtime()
      return undefined
    }

    const socket = connectRealtime()
    if (!socket) return undefined

    function handleConnect() {
      setRealtimeError('')
    }

    function handleConnectError(error) {
      setRealtimeError(error.message || 'Koneksi realtime tidak tersedia.')
    }

    socket.on('connect', handleConnect)
    socket.on('connect_error', handleConnectError)
    return () => {
      socket.off('connect', handleConnect)
      socket.off('connect_error', handleConnectError)
      disconnectRealtime()
    }
  }, [currentUser])

  async function logout() {
    await apiRequest('/api/auth/logout', { method: 'POST' })
    setCurrentUser(null)
    setRealtimeError('')
    navigate('/login', { replace: true })
  }

  function handleAuthenticated(user) {
    setRealtimeError('')
    setCurrentUser(user)
    const inviteCode = new URLSearchParams(location.search).get('kode')
    const destination = user.role === 'Guru'
      ? '/guru/beranda'
      : inviteCode && /^\d{6}$/.test(inviteCode)
        ? `/arena?kode=${encodeURIComponent(inviteCode)}`
        : '/arena'
    navigate(destination, { replace: true })
  }

  if (checkingSession) {
    return <main className="auth-loading" aria-label="Memuat akun">Memuat GameEdu...</main>
  }

  if (!currentUser) {
    return (
      <AuthPage
        onAuthenticated={handleAuthenticated}
        initialError={authError}
        previewMode={isPreviewMode()}
      />
    )
  }

  if (currentUser.role === 'Guru') {
    return (
      <>
        <RealtimeNotice error={realtimeError} />
        <Routes>
        <Route path="/guru" element={<GuruLayout user={currentUser} onLogout={logout} />}>
          <Route index element={<Navigate to="beranda" replace />} />
          <Route path="beranda" element={<GuruDashboardPage />} />
          <Route path="bank-soal" element={<GuruDashboardPage />} />
          <Route path="soal/tambah" element={<GuruDashboardPage />} />
          <Route path="soal/:questionId/edit" element={<GuruDashboardPage />} />
          <Route path="sesi" element={<GuruDashboardPage />} />
          <Route path="sesi/buat" element={<GuruDashboardPage />} />
          <Route path="kelas" element={<GuruDashboardPage />} />
          <Route path="laporan" element={<GuruDashboardPage />} />
          <Route path="pengaturan" element={<GuruDashboardPage />} />
          <Route path="*" element={<Navigate to="beranda" replace />} />
        </Route>
        <Route path="/arena/speed/:kodeRoom" element={<ArenaLayout user={currentUser} onLogout={logout} />}>
          <Route index element={<ArenaGamePage />} />
        </Route>
        <Route path="/arena/sawah/:kodeRoom" element={<ArenaLayout user={currentUser} onLogout={logout} />}>
          <Route index element={<ArenaGamePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/guru/beranda" replace />} />
        </Routes>
      </>
    )
  }

  return (
    <>
      <RealtimeNotice error={realtimeError} />
      <Routes>
        <Route path="/arena" element={<ArenaLayout user={currentUser} onLogout={logout} />}>
          <Route index element={<ArenaLoginPage />} />
          <Route path="beranda" element={<ArenaBerandaPage />} />
          <Route path="game" element={<ArenaBerandaPage />} />
          <Route path="progress" element={<ArenaBerandaPage />} />
          <Route path="arena" element={<ArenaBerandaPage />} />
          <Route path="riwayat" element={<ArenaBerandaPage />} />
          <Route path="speed/:kodeRoom" element={<ArenaGamePage />} />
          <Route path="sawah/:kodeRoom" element={<ArenaGamePage />} />
          <Route path="*" element={<Navigate to="beranda" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/arena" replace />} />
      </Routes>
    </>
  )
}

function RealtimeNotice({ error }) {
  if (!error) return null

  return (
    <div className="realtime-notice" role="status">
      Koneksi realtime terputus: {error}
    </div>
  )
}
