import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { isPreviewMode } from '../../services/api.js'
import {
  changeStudentPreviewQuestion,
  claimStudentPreviewTerritory,
  joinStudentSession,
  loadStudentDashboard,
  loadStudentPreviewHistory,
  loadStudentPreviewRoom,
  loadStudentPreviewRooms,
  submitStudentPreviewAnswer,
} from '../../services/studentApi.js'
import { connectRealtime, emitRealtime } from '../../services/socket.js'
import GameSessionView from './components/GameSessionView.jsx'
import StudentDashboardView from './components/StudentDashboardView.jsx'
import { studentPageTitles } from './studentNavigation.js'
import './StudentDashboard.css'

const studentPaths = {
  dashboard: 'beranda',
  games: 'game',
  progress: 'progress',
  arenas: 'arena',
  history: 'riwayat',
}

function studentViewFromPath(pathname) {
  const path = pathname.replace(/^\/arena\/?/, '')
  if (!path) return 'arenas'
  if (path === 'game') return 'games'
  if (path === 'progress') return 'progress'
  if (path === 'arena') return 'arenas'
  if (path === 'riwayat') return 'history'
  return 'dashboard'
}

function studentHistoryState(state) {
  return state?.usr?.asalinkStudent || state?.asalinkStudent
}

export default function ArenaDashboard({ user, onLogout, initialRoom = null, onExit }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { kodeRoom } = useParams()
  const autoJoinCode = useRef('')
  const savedRoute = location.state?.asalinkStudent
    || studentHistoryState(window.history.state)
  const activeView = savedRoute?.userId === user.id && studentPageTitles[savedRoute.view]
    ? savedRoute.view
    : studentViewFromPath(location.pathname)
  const routeRoomCode = kodeRoom || (savedRoute?.userId === user.id ? savedRoute.roomCode : null)
  const [rooms, setRooms] = useState([])
  const [progress, setProgress] = useState({ completedSessions: 0, totalPoints: 0, bestScore: 0 })
  const [statistics, setStatistics] = useState(null)
  const [history, setHistory] = useState([])
  const [classLeaderboard, setClassLeaderboard] = useState([])
  const [loadedRoom, setLoadedRoom] = useState(initialRoom || location.state?.room || null)
  const activeRoom = loadedRoom?.code === routeRoomCode
    ? loadedRoom
    : location.state?.room?.code === routeRoomCode
      ? location.state.room
      : null
  const [roomCode, setRoomCode] = useState(
    () => new URLSearchParams(location.search).get('kode') || '',
  )
  const [error, setError] = useState('')
  const inviteCode = new URLSearchParams(location.search).get('kode')
  const invalidInvite = Boolean(inviteCode && !/^\d{6}$/.test(inviteCode))
  const displayError = error || (invalidInvite
    ? 'Kode arena dari QR tidak valid. Masukkan kode enam digit dari guru.'
    : '')
  const [secondsLeft, setSecondsLeft] = useState(30)
  const [logoutBusy, setLogoutBusy] = useState(false)
  const [joining, setJoining] = useState(false)
  const [dashboardLoading, setDashboardLoading] = useState(!isPreviewMode())
  const [advancingQuestion, setAdvancingQuestion] = useState(false)
  const [selectedTerritoryCell, setSelectedTerritoryCell] = useState(null)
  const [writtenAnswer, setWrittenAnswer] = useState('')
  const activeRoomCode = activeRoom?.code
  const selectedCell = activeRoom?.territory
    && selectedTerritoryCell?.roomCode === activeRoom.code
    && selectedTerritoryCell?.turnIndex === activeRoom.territory.turnIndex
    ? selectedTerritoryCell.cell
    : null

  useEffect(() => {
    const savedRoute = location.state?.asalinkStudent
      || studentHistoryState(window.history.state)
    const routeBelongsToUser = savedRoute?.userId === user.id
    const roomCode = kodeRoom || (routeBelongsToUser ? savedRoute.roomCode : null)

    if (!roomCode) {
      return
    }

    const roomFromNavigation = location.state?.room
    if (roomFromNavigation?.code === roomCode
      && (isPreviewMode() || !roomFromNavigation.live)) {
      return
    }

    if (isPreviewMode()) {
      let active = true
      loadStudentPreviewRoom(roomCode)
        .then((room) => {
          if (active) setLoadedRoom(room)
        })
        .catch((requestError) => {
          if (active) setError(requestError.message)
        })
      return () => { active = false }
    }

    let active = true
    let joiningRoom = false
    let joinedRoom = false
    let latestQuestion = null
    let latestAnswerResult = null
    const socket = connectRealtime()
    if (!socket) {
      queueMicrotask(() => {
        if (active) setError('Masuk terlebih dahulu untuk terhubung ke arena.')
      })
      return () => { active = false }
    }

    function updateRoom(update) {
      setLoadedRoom((current) => current ? update(current) : current)
    }

    function handleQuestion(question) {
      latestQuestion = question
      latestAnswerResult = null
      setWrittenAnswer('')
      updateRoom((current) => ({
        ...current,
        waitingForStart: false,
        currentQuestion: question.nomor - 1,
        durationSeconds: question.durasiDetik,
        questionStartedAt: question.mulaiAt,
        revealed: Boolean(question.jawabanDibuka),
        yourAnswer: null,
        answerResult: null,
        question: {
          id: String(question.soalId),
          type: question.tipe,
          prompt: question.teks,
          options: question.opsi.map((option) => ({
            id: option.huruf,
            label: option.teks,
          })),
        },
      }))
    }

    function handlePlayerJoined(player) {
      updateRoom((current) => ({
        ...current,
        players: current.players.some((item) => item.id === String(player.id))
          ? current.players
          : [...current.players, {
              id: String(player.id),
              name: player.nama,
              team: player.tim,
              score: 0,
              answered: false,
            }],
      }))
    }

    function handleAnswerCount(result) {
      updateRoom((current) => ({
        ...current,
        players: current.players.map((player) => (
          player.id === String(result.siswaId) ? { ...player, answered: true } : player
        )),
      }))
    }

    function handleAnswerResult(result) {
      latestAnswerResult = result
      updateRoom((current) => ({
        ...current,
        revealed: true,
        answerResult: result,
      }))
    }

    function handleLeaderboard(rows) {
      updateRoom((current) => ({
        ...current,
        players: rows.map((player) => {
          const existing = current.players.find((item) => String(item.id) === String(player.id))
          return {
            id: String(player.id),
            name: player.nama,
            team: player.tim,
            score: Number(player.poin),
            answered: existing?.answered || false,
            capturedTiles: player.capturedTiles ?? existing?.capturedTiles ?? null,
          }
        }),
      }))
    }

    function handleSawahUpdate(territory) {
      setSelectedTerritoryCell(null)
      updateRoom((current) => ({
        ...current,
        waitingForStart: false,
        finished: Boolean(territory.finished || current.finished),
        players: Array.isArray(territory.players) ? territory.players : current.players,
        territory: {
          board: territory.board,
          boardSize: territory.boardSize,
          turnIndex: territory.turnIndex,
          turnCount: territory.turnCount,
          currentPlayerId: territory.currentPlayerId,
          currentPlayerName: territory.currentPlayerName,
          timGiliran: territory.timGiliran,
          filledCount: territory.filledCount,
          capturedCount: territory.capturedCount,
          lastTurn: territory.lastTurn,
        },
      }))
    }

    function handleGameEnd(result) {
      handleLeaderboard(result.skorAkhir)
      updateRoom((current) => ({ ...current, finished: true, waitingForStart: false }))
    }

    async function joinRoom() {
      if (!active || joiningRoom || !socket.connected) return
      joiningRoom = true
      try {
        const joined = await emitRealtime('room:join', { kodeRoom: roomCode })
        joinedRoom = true
        if (!active) {
          emitRealtime('room:leave').catch((requestError) => {
            console.error('Gagal keluar dari room realtime:', requestError)
          })
          return
        }
        const session = joined.sesi
        const baseRoom = {
          sessionId: String(joined.sesiId),
          code: session.code,
          title: session.title,
          subject: session.subject,
          chapter: session.chapter,
          gameType: session.gameType,
          status: session.status,
          className: session.className,
          quizTitle: session.quizTitle,
          questionCount: session.questionCount,
          currentQuestion: -1,
          durationSeconds: 30,
          question: null,
          questionStartedAt: null,
          players: joined.players,
          territory: joined.territory || null,
          finished: false,
          waitingForStart: session.status !== 'berlangsung',
          live: true,
          revealed: false,
          yourAnswer: joined.yourAnswer || null,
        }
        setLoadedRoom(baseRoom)
        if (latestQuestion) handleQuestion(latestQuestion)
        if (joined.yourAnswer || latestAnswerResult) {
          setLoadedRoom((current) => ({
            ...current,
            yourAnswer: joined.yourAnswer || current.yourAnswer,
            answerResult: latestAnswerResult || current.answerResult,
            revealed: current.revealed || Boolean(latestAnswerResult),
          }))
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        joiningRoom = false
      }
    }

    socket.on('question:show', handleQuestion)
    socket.on('room:player-joined', handlePlayerJoined)
    socket.on('answer:count', handleAnswerCount)
    socket.on('answer:result', handleAnswerResult)
    socket.on('leaderboard:update', handleLeaderboard)
    socket.on('sawah:update', handleSawahUpdate)
    socket.on('game:end', handleGameEnd)
    socket.on('connect', joinRoom)
    if (socket.connected) joinRoom()

    return () => {
      active = false
      socket.off('question:show', handleQuestion)
      socket.off('room:player-joined', handlePlayerJoined)
      socket.off('answer:count', handleAnswerCount)
      socket.off('answer:result', handleAnswerResult)
      socket.off('leaderboard:update', handleLeaderboard)
      socket.off('sawah:update', handleSawahUpdate)
      socket.off('game:end', handleGameEnd)
      socket.off('connect', joinRoom)
      if (joinedRoom) {
        emitRealtime('room:leave').catch((requestError) => {
          console.error('Gagal keluar dari room realtime:', requestError)
        })
      }
    }
  }, [kodeRoom, location.pathname, location.state, user.id])

  useEffect(() => {
    if (activeRoomCode || kodeRoom) return undefined

    if (!isPreviewMode()) {
      let active = true
      async function refreshLiveDashboard() {
        try {
          const data = await loadStudentDashboard()
          if (!active) return
          setRooms(data.rooms)
          setStatistics(data.statistics)
          setHistory(data.history)
          setClassLeaderboard(data.classLeaderboard)
          setProgress({
            completedSessions: data.statistics.jumlahLatihan,
            totalPoints: data.history.reduce((total, item) => total + item.score, 0),
            bestScore: Math.max(0, ...data.history.map((item) => item.score)),
          })
          setError('')
        } catch (requestError) {
          if (active) setError(requestError.message)
        } finally {
          if (active) setDashboardLoading(false)
        }
      }

      refreshLiveDashboard()
      const intervalId = window.setInterval(refreshLiveDashboard, 10000)
      return () => {
        active = false
        window.clearInterval(intervalId)
      }
    }

    let active = true
    async function refreshRooms() {
      try {
        const data = await loadStudentPreviewRooms()
        if (active) {
          setRooms(data.rooms)
          setProgress(data.progress)
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      }
    }

    refreshRooms()
    const intervalId = window.setInterval(refreshRooms, 2500)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [activeRoomCode, kodeRoom])

  useEffect(() => {
    if (activeRoomCode || kodeRoom) return undefined
    if (!isPreviewMode()) return undefined

    let active = true
    loadStudentPreviewHistory()
      .then((data) => {
        if (active) {
          setHistory(data.history)
          setClassLeaderboard(data.leaderboard)
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })

    return () => { active = false }
  }, [activeRoomCode, kodeRoom])

  useEffect(() => {
    if (!activeRoomCode) return undefined
    if (!isPreviewMode()) return undefined

    let active = true
    async function refreshRoom() {
      try {
        const room = await loadStudentPreviewRoom(activeRoomCode)
        if (active) setLoadedRoom(room)
      } catch (requestError) {
        if (active) setError(requestError.message)
      }
    }

    refreshRoom()
    const intervalId = window.setInterval(refreshRoom, 1200)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [activeRoomCode])

  useEffect(() => {
    if (!activeRoom?.questionStartedAt || activeRoom.finished) return undefined

    const durationSeconds = activeRoom.durationSeconds || 30
    function updateClock() {
      const elapsed = Math.floor((Date.now() - activeRoom.questionStartedAt) / 1000)
      setSecondsLeft(Math.max(0, durationSeconds - elapsed))
    }
    updateClock()
    const intervalId = window.setInterval(updateClock, 1000)
    return () => window.clearInterval(intervalId)
  }, [activeRoom?.questionStartedAt, activeRoom?.finished, activeRoom?.durationSeconds])

  async function joinArena(event) {
    event.preventDefault()
    if (invalidInvite) navigate('/arena', { replace: true })
    await joinArenaWithCode(roomCode)
  }

  const writeStudentHistory = useCallback((route, room = null) => {
    const path = route.roomCode
      ? `/arena/${route.gameType === 'territory_grid' ? 'sawah' : 'speed'}/${encodeURIComponent(route.roomCode)}`
      : `/arena/${studentPaths[route.view] || 'beranda'}`
    navigate(path, { state: { asalinkStudent: route, room } })
  }, [navigate])

  const joinArenaWithCode = useCallback(async (code) => {
    setError('')
    setJoining(true)
    try {
      const data = await joinStudentSession(code)
      setRoomCode('')
      if (user.role === 'Murid') {
        const room = data.room || {
          code: data.kodeRoom,
          sessionId: String(data.sesiId),
          title: data.nama,
          gameType: data.template === 'rebut_sawah' ? 'territory_grid' : 'speed_clash',
          status: data.status,
          subject: data.mapel,
          chapter: data.bab,
          questionCount: data.jumlahSoal,
          currentQuestion: -1,
          durationSeconds: 30,
          question: null,
          questionStartedAt: null,
          players: [],
          finished: false,
          waitingForStart: data.status !== 'berlangsung',
          live: true,
        }
        writeStudentHistory({
          gameType: room.gameType,
          roomCode: room.code,
          userId: user.id,
          view: activeView,
        }, room)
        setLoadedRoom(room)
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setJoining(false)
    }
  }, [activeView, user.id, user.role, writeStudentHistory])

  useEffect(() => {
    if (!inviteCode || invalidInvite || autoJoinCode.current === inviteCode) return

    autoJoinCode.current = inviteCode
    joinArenaWithCode(inviteCode)
  }, [inviteCode, invalidInvite, joinArenaWithCode])

  function navigateToView(view) {
    if (!studentPageTitles[view] || view === activeView) return
    writeStudentHistory({ view, userId: user.id })
    setSelectedTerritoryCell(null)
    setError('')
  }

  async function answerQuestion(answer) {
    setError('')
    try {
      if (activeRoom.live) {
        await emitRealtime('answer:submit', {
          soalId: activeRoom.question.id,
          ...(activeRoom.question.type === 'isian' ? { isian: answer } : { opsi: answer }),
          waktuMs: Math.max(0, Date.now() - activeRoom.questionStartedAt),
        })
        setLoadedRoom((current) => ({ ...current, yourAnswer: answer }))
        setWrittenAnswer('')
        return
      }
      const data = await submitStudentPreviewAnswer(activeRoom.code, answer)
      setLoadedRoom(data.room)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function claimTerritoryCell(answer) {
    if (selectedCell === null) {
      setError('Pilih petak yang masih tersedia terlebih dahulu.')
      return
    }

    setError('')
    try {
      if (activeRoom.live) {
        await emitRealtime('sawah:pick', {
          cell: selectedCell,
          soalId: activeRoom.question?.id,
          ...(activeRoom.question?.type === 'isian' ? { isian: answer } : { opsi: answer }),
          waktuMs: Math.max(0, Date.now() - (activeRoom.questionStartedAt || Date.now())),
        })
        setSelectedTerritoryCell(null)
        setWrittenAnswer('')
        return
      }
      const data = await claimStudentPreviewTerritory(activeRoom.code, {
        cell: selectedCell,
        answer,
        turnIndex: activeRoom.territory.turnIndex,
      })
      setSelectedTerritoryCell(null)
      setLoadedRoom(data.room)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function changeQuestion(action) {
    if (advancingQuestion) return
    setError('')
    setAdvancingQuestion(true)
    try {
      if (activeRoom.live) {
        await emitRealtime(activeRoom.gameType === 'territory_grid' ? 'sawah:skip' : 'question:next')
        return
      }
      const data = await changeStudentPreviewQuestion(
        activeRoom.code,
        action,
        activeRoom.currentQuestion,
      )
      setLoadedRoom(data.room)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setAdvancingQuestion(false)
    }
  }

  async function startLiveGame() {
    setError('')
    try {
      await emitRealtime('game:start', { sesiId: activeRoom.sessionId })
      setLoadedRoom((current) => ({ ...current, waitingForStart: false }))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function revealLiveAnswer() {
    setError('')
    try {
      const result = await emitRealtime('answer:reveal', {
        soalId: activeRoom.question.id,
      })
      setLoadedRoom((current) => ({
        ...current,
        revealed: true,
        question: {
          ...current.question,
          correctOption: result.kunci,
          explanation: result.pembahasan,
        },
      }))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function logout() {
    setLogoutBusy(true)
    setError('')
    try {
      await onLogout()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLogoutBusy(false)
    }
  }

  async function returnToDashboard() {
    if (activeRoom?.live) {
      try {
        await emitRealtime('room:leave')
      } catch (requestError) {
        setError(requestError.message)
        return
      }
    }
    if (onExit) {
      onExit()
      return
    }
    navigate(user.role === 'Guru' ? '/guru/sesi' : '/arena/beranda')
  }

  if (activeRoom) {
    return (
      <GameSessionView
        user={user}
        room={activeRoom}
        onExit={onExit}
        onReturn={returnToDashboard}
        onLogout={logout}
        logoutBusy={logoutBusy}
        secondsLeft={secondsLeft}
        error={displayError}
        selectedCell={selectedCell}
        writtenAnswer={writtenAnswer}
        onWrittenAnswerChange={setWrittenAnswer}
        onSelectCell={(cell) => setSelectedTerritoryCell({
          roomCode: activeRoom.code,
          turnIndex: activeRoom.territory.turnIndex,
          cell,
        })}
        onAnswer={answerQuestion}
        onStartGame={startLiveGame}
        onRevealAnswer={revealLiveAnswer}
        onClaimTerritory={claimTerritoryCell}
        onChangeQuestion={changeQuestion}
        advancingQuestion={advancingQuestion}
      />
    )
  }

  return (
    <StudentDashboardView
      user={user}
      activeView={activeView}
      onNavigate={navigateToView}
      onLogout={logout}
      logoutBusy={logoutBusy}
      error={displayError}
      loading={dashboardLoading}
      liveApi={!isPreviewMode()}
      rooms={rooms}
      progress={progress}
      statistics={statistics}
      history={history}
      classLeaderboard={classLeaderboard}
      roomCode={roomCode}
      onRoomCodeChange={setRoomCode}
      onJoin={joinArena}
      onJoinRoom={joinArenaWithCode}
      joining={joining}
    />
  )
}
