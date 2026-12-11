import StudentSidebar from '../../../components/sidebars/StudentSidebar.jsx'
import AnswerReviewList from './AnswerReviewList.jsx'
import Leaderboard from './Leaderboard.jsx'
import { studentPageTitles } from '../studentNavigation.js'

export default function StudentDashboardView({
  user,
  activeView,
  onNavigate,
  onLogout,
  logoutBusy,
  error,
  loading,
  liveApi,
  rooms,
  progress,
  statistics,
  history,
  classLeaderboard,
  roomCode,
  onRoomCodeChange,
  onJoin,
  onJoinRoom,
  joining,
}) {
  const openRooms = rooms
  const joinedRoom = openRooms.find((room) => room.joined)
  const completedSessions = statistics
    ? statistics.jumlahLatihan
    : Math.max(progress.completedSessions, history.length)
  const totalPoints = Math.max(
    progress.totalPoints,
    history.reduce((total, item) => total + (Number(item.score) || 0), 0),
  )
  const bestScore = Math.max(
    progress.bestScore,
    ...history.map((item) => Number(item.score) || 0),
  )
  const nextSessionGoal = (Math.floor(completedSessions / 3) + 1) * 3
  const sessionGoalProgress = ((completedSessions % 3) / 3) * 100
  const progressCards = statistics
    ? [
        { icon: '✓', label: 'Latihan selesai', value: statistics.jumlahLatihan, detail: 'tersimpan di akun', color: 'blue' },
        { icon: '◎', label: 'Jawaban benar', value: statistics.jumlahBenar, detail: `dari ${statistics.jumlahJawaban} jawaban`, color: 'green' },
        { icon: '%', label: 'Akurasi latihan', value: `${statistics.akurasiPersen}%`, detail: 'seluruh jawaban latihan', color: 'orange' },
        { icon: '★', label: 'Skor tertinggi', value: bestScore.toLocaleString('id-ID'), detail: 'dari 5 latihan terakhir', color: 'purple' },
      ]
    : [
        { icon: '🎮', label: 'Total game', value: 2, detail: 'game tersedia', color: 'purple' },
        { icon: '🏆', label: 'Game selesai', value: completedSessions, detail: 'arena dituntaskan', color: 'blue' },
        { icon: '📈', label: 'Progress', value: `${Math.round(sessionGoalProgress)}%`, detail: 'menuju target belajar', color: 'green' },
        { icon: '⭐', label: 'Skor tertinggi', value: bestScore.toLocaleString('id-ID'), detail: `${totalPoints.toLocaleString('id-ID')} total poin`, color: 'orange' },
      ]
  const recentActivities = [...history]
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
    .slice(0, 3)
  const achievements = [
    { title: 'Mulai Berpetualang', detail: `Selesaikan ${liveApi ? 'latihan' : 'arena'} pertamamu`, unlocked: completedSessions >= 1 },
    { title: 'Murid Tekun', detail: `Selesaikan 5 ${liveApi ? 'latihan' : 'arena'}`, unlocked: completedSessions >= 5 },
    { title: 'Pengumpul Poin', detail: 'Kumpulkan 1.000 poin', unlocked: totalPoints >= 1000 },
  ]

  function scrollToJoinForm() {
    document.getElementById('student-join')?.scrollIntoView({ behavior: 'smooth' })
  }

  const gameCards = (
    <div className="student-game-cards">
      <article className="student-game-card">
        <div className="student-game-art is-math" aria-hidden="true">
          <span>+</span><span>−</span><span>×</span><span>÷</span>
        </div>
        <div className="student-game-card-copy">
          <h3>Speed Clash</h3>
          <p>Kuis cepat dari guru. Jawab soal dan kumpulkan poin!</p>
          <button type="button" onClick={scrollToJoinForm}><span aria-hidden="true">▶</span> Mainkan</button>
        </div>
      </article>
      <article className="student-game-card">
        <div className="student-game-art is-territory" aria-hidden="true">
          <span /><span /><span /><span /><span /><span /><span /><span /><span />
        </div>
        <div className="student-game-card-copy">
          <h3>Territory Grid</h3>
          <p>{liveApi
            ? 'Mode realtime ini belum tersedia. Gabung ke Speed Clash dengan kode dari guru.'
            : 'Rebut petak di papan 5×5 sambil menjawab soal.'}</p>
          <button type="button" onClick={scrollToJoinForm} disabled={liveApi}>
            {liveApi ? 'Belum tersedia' : <><span aria-hidden="true">▶</span> Mainkan</>}
          </button>
        </div>
      </article>
    </div>
  )
  const joinForm = (
    <form className="join-arena-form" id="student-join" onSubmit={onJoin}>
      <div className="join-arena-heading">
        <label htmlFor="room-code">Gabung ke arena</label>
        <span>6 DIGIT</span>
      </div>
      <p>Masukkan kode enam digit dari guru untuk bergabung ke Speed Clash atau Territory Grid.</p>
      <div>
        <input
          id="room-code"
          inputMode="numeric"
          maxLength={6}
          pattern="[0-9]{6}"
          placeholder="Masukkan 6 digit kode"
          value={roomCode}
          onChange={(event) => onRoomCodeChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
          required
        />
        <button className="game-launch-button" type="submit" disabled={roomCode.length !== 6 || joining}>
          {joining ? 'Menghubungkan...' : 'Gabung'}
          {!joining && <span aria-hidden="true">→</span>}
        </button>
      </div>
    </form>
  )
  const availableArenas = (
    <section className="room-history student-available-rooms">
      <div className="history-heading"><span>Arena tersedia untukmu</span><span>{openRooms.length}</span></div>
      {openRooms.length === 0 ? (
        <div className="student-empty-arenas">
          <span aria-hidden="true">◉</span>
          <strong>Belum ada arena aktif</strong>
          <p>Saat guru membuat sesi, arenanya akan muncul di sini. Kamu juga bisa langsung memakai kode dari guru.</p>
        </div>
      ) : (
        <div className="room-list">
          {openRooms.map((room) => (
            <article className="room-list-item" key={room.code}>
              <div className="room-list-info">
                <strong>{room.title}</strong>
                <span>{room.subject || room.quizTitle || 'Sesi kelas'}</span>
                <small>{room.gameType === 'territory_grid'
                  ? 'Territory Grid'
                  : `Status: ${room.status || 'aktif'}`}</small>
              </div>
              <div className="room-list-actions">
                <span className="room-code-mini">{room.code}</span>
                <button type="button" disabled={joining} onClick={() => onJoinRoom(room.code)}>
                  {joining ? 'Menghubungkan...' : room.joined ? 'Lanjutkan' : 'Gabung'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
  const progressPanel = (
    <section className="student-progress-panel">
      <h2><span aria-hidden="true">🏆</span> Progress Belajar</h2>
      <div className="student-progress-summary">
        <div
          className="student-progress-ring"
          role="progressbar"
          aria-label={`Progres menuju target ${liveApi ? 'latihan' : 'sesi'}`}
          aria-valuenow={sessionGoalProgress}
          aria-valuemin="0"
          aria-valuemax="100"
          style={{ '--progress-value': `${sessionGoalProgress}%` }}
        >
          <strong>{Math.round(sessionGoalProgress)}%</strong>
        </div>
        <p>Kamu sudah menyelesaikan <strong>{completedSessions}</strong> {liveApi ? 'latihan' : 'arena'}. Target berikutnya {nextSessionGoal} {liveApi ? 'latihan' : 'sesi'}!</p>
      </div>
      <div className="student-progress-track"><span style={{ width: `${sessionGoalProgress}%` }} /></div>
      <small>{completedSessions % 3} dari 3 {liveApi ? 'latihan' : 'sesi'} menuju target berikutnya</small>
    </section>
  )
  const activityPanel = (
    <section className="student-activity-panel" id="student-activity">
      <h2><span aria-hidden="true">◷</span> Aktivitas terbaru</h2>
      {recentActivities.length === 0 ? (
        <div className="student-activity-empty">
          <p>{liveApi
            ? 'Aktivitas latihanmu akan muncul di sini setelah kamu menyelesaikan latihan.'
            : 'Aktivitas permainanmu akan muncul di sini setelah kamu menyelesaikan arena.'}</p>
        </div>
      ) : (
        <ol className="student-activity-list">
          {recentActivities.map((item) => (
            <li key={item.code || item.id}>
              <span className="student-activity-dot" aria-hidden="true" />
              <div>
                <strong>{liveApi ? 'Menyelesaikan latihan' : 'Menyelesaikan game'} {item.title}</strong>
                <small>{item.score} poin · {new Date(liveApi ? item.createdAt : `${item.createdAt}Z`).toLocaleDateString('id-ID')}</small>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
  const achievementsPanel = (
    <section className="student-goal-card" aria-label="Target dan pencapaian">
      <span className="student-goal-icon" aria-hidden="true">🎯</span>
      <div className="student-goal-copy">
        <strong>Target berikutnya: selesaikan {nextSessionGoal} {liveApi ? 'latihan' : 'arena'}</strong>
        <small>{completedSessions % 3} dari 3 {liveApi ? 'latihan' : 'sesi'} menuju target</small>
        <div className="student-goal-progress" role="progressbar" aria-label="Progres target sesi" aria-valuenow={sessionGoalProgress} aria-valuemin="0" aria-valuemax="100">
          <span style={{ width: `${sessionGoalProgress}%` }} />
        </div>
      </div>
      <div className="student-achievements">
        {achievements.map((achievement) => (
          <div className={`student-achievement${achievement.unlocked ? ' is-unlocked' : ''}`} key={achievement.title}>
            <span aria-hidden="true">{achievement.unlocked ? '★' : '☆'}</span>
            <div><strong>{achievement.title}</strong><small>{achievement.detail}</small></div>
            <span className="student-achievement-status">{achievement.unlocked ? 'Diraih' : 'Belum'}</span>
          </div>
        ))}
      </div>
    </section>
  )
  const historyPanel = (
    <section className="student-history-section">
      <div className="student-history-heading">
        <div><span className="arena-eyebrow">PERJALANAN BELAJARMU</span><h2>{liveApi ? 'Riwayat latihan' : 'Riwayat permainan'}</h2></div>
        <span>{history.length} {liveApi ? 'latihan terakhir' : 'sesi terakhir'}</span>
      </div>
      {history.length === 0 ? (
        <div className="student-history-empty">
          <span aria-hidden="true">▤</span><strong>{liveApi ? 'Belum ada latihan selesai' : 'Belum ada permainan selesai'}</strong>
          <p>{liveApi
            ? 'Latihan yang sudah kamu selesaikan akan tercatat di sini.'
            : 'Setelah menyelesaikan arena, kamu bisa melihat skor dan pembahasannya di sini.'}</p>
        </div>
      ) : liveApi ? (
        <div className="student-history-list">
          {history.map((item) => (
            <article className="student-history-card" key={item.id}>
              <div className="student-history-summary">
                <span className="student-history-game-icon">LT</span>
                <div><strong>{item.title}</strong><small>Latihan mandiri</small><small>{new Date(item.createdAt).toLocaleDateString('id-ID')}</small></div>
                <strong className="student-history-score">{item.score} poin</strong>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="student-history-list">
          {history.map((item) => (
            <article className="student-history-card" key={item.code}>
              <div className="student-history-summary">
                <span className="student-history-game-icon">{item.gameType === 'territory_grid' ? 'TG' : 'SC'}</span>
                <div><strong>{item.title}</strong><small>{item.subject} · {item.chapter} · Guru {item.hostName}</small><small>{new Date(`${item.createdAt}Z`).toLocaleDateString('id-ID')}</small></div>
                <strong className="student-history-score">{item.score} poin</strong>
              </div>
              <details className="student-history-review">
                <summary>Lihat pembahasan ({item.answerReview.length} soal)</summary>
                <AnswerReviewList answers={item.answerReview} gameType={item.gameType} />
              </details>
            </article>
          ))}
        </div>
      )}
    </section>
  )

  return (
    <div className="arena-app student-dashboard">
      <StudentSidebar user={user} activeItem={activeView} onNavigate={onNavigate} />

      <div className="student-workspace">
        <header className="student-topbar">
          <div className="student-breadcrumb"><span>GameEdu</span><b>/</b><strong>{studentPageTitles[activeView]}</strong></div>
          <div className="student-topbar-actions">
            <span className="student-mode-pill"><i /> Murid · {liveApi ? 'Terhubung' : 'Pratinjau'}</span>
            <button className="student-notification-button" type="button" aria-label="Lihat aktivitas terbaru" onClick={() => onNavigate('dashboard')}>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" />
              </svg>
            </button>
            <span className="student-topbar-profile">
              <span className="student-topbar-avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
              <span className="student-topbar-name">{user.name}</span>
            </span>
            <button className="student-logout" type="button" onClick={onLogout} disabled={logoutBusy}>
              {logoutBusy ? 'Keluar...' : 'Keluar'}
            </button>
          </div>
        </header>

        <main className="student-content">
          {loading && <p className="student-loading" role="status">Memuat aktivitas dan arena kelas...</p>}
          {error && <p className="arena-error dashboard-error" role="alert">{error}</p>}

          {activeView === 'dashboard' && (
            <div className="student-dashboard-layout" id="student-home">
              <div className="student-dashboard-main-column">
                <section className="student-welcome">
                  <div className="student-welcome-copy">
                    <span className="student-eyebrow">BELAJAR LEBIH SERU SETIAP HARI</span>
                    <h1>Selamat datang di GameEdu, {user.name.split(' ')[0]}!</h1>
                    <p>Belajar lebih seru dengan game edukasi yang interaktif dan menyenangkan.</p>
                    <button className="student-welcome-button" type="button" onClick={() => onNavigate('games')}>
                      <span aria-hidden="true">▶</span> Mulai sekarang
                    </button>
                  </div>
                  <div className="student-welcome-art" aria-hidden="true">
                    <span className="student-art-spark">✦</span>
                    <span className="student-art-tile art-tile-one">+</span>
                    <span className="student-art-tile art-tile-two">🎮</span>
                    <span className="student-art-tile art-tile-three">💡</span>
                    <span className="student-art-tile art-tile-four">×</span>
                    <span className="student-art-tile art-tile-five">★</span>
                  </div>
                </section>

                <section className="student-progress-grid student-stat-grid" aria-label="Ringkasan belajarmu">
                  {progressCards.map((card) => (
                    <article className={`student-progress-card student-stat-card is-${card.color}`} key={card.label}>
                      <span className="student-progress-icon" aria-hidden="true">{card.icon}</span>
                      <div><small>{card.label}</small><strong>{card.value}</strong><span>{card.detail}</span></div>
                    </article>
                  ))}
                </section>

                <section className={`student-resume-card${joinedRoom ? ' has-joined-room' : ''}`} aria-label="Lanjutkan belajar">
                  <span className="student-resume-icon" aria-hidden="true">{joinedRoom ? '▶' : '✦'}</span>
                  <div className="student-resume-copy">
                    <span className="student-resume-kicker">{joinedRoom ? 'PERMAINANMU MENUNGGU' : 'SIAP UNTUK MULAI?'}</span>
                    <strong>{joinedRoom ? `Lanjutkan ${joinedRoom.title}` : 'Belum ada arena yang kamu ikuti'}</strong>
                    <p>{joinedRoom
                        ? `${joinedRoom.subject || 'Kuis kelas'} · Kode ${joinedRoom.code} · ${joinedRoom.status || 'siap'}`
                      : openRooms.length
                        ? 'Ada arena aktif yang bisa kamu ikuti. Pilih arena dan mulai bermain bersama teman.'
                        : 'Masukkan kode dari guru atau tunggu arena baru muncul di daftar.'}</p>
                  </div>
                  <button
                    className="student-resume-button"
                    type="button"
                    onClick={() => joinedRoom
                      ? onJoinRoom(joinedRoom.code)
                      : onNavigate(openRooms.length ? 'arenas' : 'games')}
                    disabled={joining}
                  >
                    {joining ? 'Menghubungkan...' : joinedRoom ? 'Lanjutkan' : openRooms.length ? 'Lihat arena' : 'Gabung arena'}
                    {!joining && <span aria-hidden="true">→</span>}
                  </button>
                </section>
                <section className="student-dashboard-shortcut">
                  <div><span className="arena-eyebrow">SIAP BERMAIN?</span><h2>Pilih game favoritmu</h2></div>
                  <button type="button" onClick={() => onNavigate('games')}>Lihat semua game <span aria-hidden="true">→</span></button>
                </section>
              </div>

              <aside className="student-dashboard-rail">
                {progressPanel}
                {activityPanel}
                {joinedRoom && (
                  <section className="student-active-room-panel">
                    <span>PERMAINAN BERLANGSUNG</span>
                    <strong>{joinedRoom.title}</strong>
                    <p>{joinedRoom.subject || 'Matematika'} · Kode {joinedRoom.code}</p>
                    <button type="button" onClick={() => onJoinRoom(joinedRoom.code)} disabled={joining}>
                      {joining ? 'Menghubungkan...' : 'Lanjutkan game'}
                    </button>
                  </section>
                )}
              </aside>
            </div>
          )}

          {activeView === 'games' && (
            <section className="student-view-page" id="student-games">
              <header className="student-page-heading">
                <span className="arena-eyebrow">PILIH PERMAINAN</span>
                <h1>Game</h1>
                <p>Pilih permainan edukasi atau masukkan kode dari gurumu untuk mulai bermain.</p>
              </header>
              <section className="student-games-section">
                <div className="student-section-heading">
                  <div><span className="arena-eyebrow">TERSEDIA UNTUKMU</span><h2>Daftar game</h2></div>
                  <span className="games-count">{liveApi ? '1 tersedia' : '2 game'}</span>
                </div>
                {gameCards}
              </section>
              {joinForm}
            </section>
          )}

          {activeView === 'arenas' && (
            <section className="student-view-page" id="student-rooms">
              <header className="student-page-heading">
                <span className="arena-eyebrow">BERMAIN BERSAMA TEMAN</span>
                <h1>Arena</h1>
                <p>Gabung ke arena aktif yang dibuat guru, atau masukkan kode arena secara langsung.</p>
              </header>
              {availableArenas}
              {joinForm}
            </section>
          )}

          {activeView === 'progress' && (
            <section className="student-view-page" id="student-progress">
              <header className="student-page-heading">
                <span className="arena-eyebrow">LANGKAH KECIL, PRESTASI BESAR</span>
                <h1>Progress belajar</h1>
                <p>{liveApi
                  ? 'Lihat hasil latihan, akurasi jawaban, target, dan pencapaian belajarmu.'
                  : 'Lihat ringkasan sesi, poin, target, dan pencapaian belajarmu.'}</p>
              </header>
              <section className="student-progress-grid student-stat-grid" aria-label="Ringkasan belajarmu">
                {progressCards.map((card) => (
                  <article className={`student-progress-card student-stat-card is-${card.color}`} key={card.label}>
                    <span className="student-progress-icon" aria-hidden="true">{card.icon}</span>
                    <div><small>{card.label}</small><strong>{card.value}</strong><span>{card.detail}</span></div>
                  </article>
                ))}
              </section>
              <div className="student-progress-page-grid">
                {progressPanel}
                {achievementsPanel}
              </div>
              {classLeaderboard.length > 0 && (
                <section className="student-page-panel">
                  <h2>Peringkat kelas</h2>
                  <Leaderboard players={classLeaderboard} currentUserId={String(user.id)} />
                </section>
              )}
            </section>
          )}

          {activeView === 'history' && (
            <section className="student-view-page" id="student-history">
              <header className="student-page-heading">
                <span className="arena-eyebrow">PERJALANAN BELAJARMU</span>
                <h1>{liveApi ? 'Riwayat latihan' : 'Riwayat permainan'}</h1>
                <p>{liveApi
                  ? 'Lihat latihan mandiri yang sudah tersimpan di akunmu.'
                  : 'Lihat kembali permainan yang sudah kamu selesaikan dan pelajari pembahasannya.'}</p>
              </header>
              {historyPanel}
            </section>
          )}

          <footer className="arena-dashboard-footer">GameEdu · Belajar jadi lebih seru!</footer>
        </main>
      </div>
    </div>
  )
}
