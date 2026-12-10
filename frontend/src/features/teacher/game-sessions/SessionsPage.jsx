import PageHeading from '../components/PageHeading.jsx'

export default function SessionsPage({ rooms, onCreate, onOpen, canOpen = true }) {
  return (
    <>
      <PageHeading
        eyebrow="BELAJAR BERSAMA"
        title="Sesi Game"
        description="Buat sesi dan bagikan kode room kepada murid di kelas."
      >
        <button className="teacher-primary-button" type="button" onClick={onCreate}><span>＋</span> Buat sesi game</button>
      </PageHeading>
      <section className="teacher-panel">
        <div className="teacher-panel-heading">
          <div><h2>Daftar sesi</h2><p>Periksa kode room dan status setiap sesi.</p></div>
          <span className="teacher-session-count"><i /> {rooms.length} sesi</span>
        </div>
        {rooms.length === 0 ? (
          <div className="teacher-empty-state">
            <span className="teacher-empty-icon">◉</span>
            <h3>Belum ada sesi aktif</h3>
            <p>Mulai sesi game, lalu bagikan kode enam digit ke muridmu.</p>
            <button className="teacher-primary-button" type="button" onClick={onCreate}><span>＋</span> Buat sesi pertama</button>
          </div>
        ) : (
          <div className="teacher-session-list">
            {rooms.map((room) => (
              <article className="teacher-session-card" key={room.code}>
                <span className="teacher-session-game">{room.gameType === 'territory_grid' ? 'TG' : 'SC'}</span>
                <div><strong>{room.title}</strong><small>{room.status
                  ? `${room.className} · ${room.quizTitle} · Status ${room.status}`
                  : `${room.playerCount} murid sudah bergabung · ${room.gameType === 'territory_grid'
                    ? `Petak ${room.boardProgress}/25`
                    : `Soal ${Math.min(room.currentQuestion + 1, room.questionCount)} dari ${room.questionCount}`}`}</small></div>
                <span className="teacher-session-code">Kode <b>{room.code}</b></span>
                {canOpen
                  ? <button className="teacher-outline-button" type="button" onClick={() => onOpen(room.code)}>Buka sesi</button>
                  : <span className="teacher-session-status">Belum bisa dibuka</span>}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
