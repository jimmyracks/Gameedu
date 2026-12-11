import { QRCodeSVG } from 'qrcode.react'
import BrandMark from '../../../components/BrandMark.jsx'
import AnswerReviewList from './AnswerReviewList.jsx'
import Leaderboard from './Leaderboard.jsx'
import TerritoryBoard from './TerritoryBoard.jsx'

export default function GameSessionView({
  user,
  room,
  onExit,
  onReturn,
  onLogout,
  logoutBusy,
  secondsLeft,
  error,
  writtenAnswer,
  onWrittenAnswerChange,
  selectedCell,
  onSelectCell,
  onAnswer,
  onStartGame,
  onRevealAnswer,
  onClaimTerritory,
  onChangeQuestion,
  advancingQuestion,
}) {
  const isHost = user.role === 'Guru'
  const isTerritoryGrid = room.gameType === 'territory_grid'
  const territory = room.territory
  const isMyTerritoryTurn = String(territory?.currentPlayerId) === String(user.id)
  const answeredCount = room.players.filter((player) => player.answered).length
  const currentPlayer = room.players.find((player) => String(player.id) === String(user.id))
  const highestScore = room.players[0]?.score || 0
  const territoryWinners = isTerritoryGrid
    ? room.players.filter((player) => player.score === highestScore)
    : []
  const joinUrl = new URL(
    `/arena?kode=${encodeURIComponent(room.code)}`,
    window.location.origin,
  ).toString()
  const canStudentAdvance = !isHost
    && !room.live
    && !isTerritoryGrid
    && (secondsLeft === 0
      || (room.players.length > 0 && answeredCount === room.players.length))

  return (
    <main className="arena-app game-screen">
      <header className="arena-header">
        <button className="arena-brand" type="button" onClick={onReturn}>
          {onExit
            ? <><span aria-hidden="true">←</span> <strong>Dashboard Guru</strong></>
            : <><BrandMark /> <strong>GameEdu</strong></>}
        </button>
        <div className="game-header-meta">
          <span>{room.title} · {room.subject || room.question?.subject || 'Matematika'} · {room.chapter || room.question?.chapter || 'Bab 3'}</span>
          <span>{!room.question && !room.finished
            ? room.waitingForStart ? 'Menunggu guru memulai' : 'Menghubungkan ke sesi'
            : isTerritoryGrid
            ? `Petak ${territory?.filledCount || 0} / 25`
            : `Soal ${Math.min(room.currentQuestion + 1, room.questionCount)} / ${room.questionCount}`}</span>
          <span className="room-code-chip">Kode room <strong>{room.code}</strong></span>
          {isHost && (
            <details className="room-qr">
              <summary>Undang murid dengan QR</summary>
              <div className="room-qr-panel">
                <QRCodeSVG
                  value={joinUrl}
                  size={136}
                  includeMargin
                  bgColor="#ffffff"
                  fgColor="#11152d"
                  role="img"
                  aria-label={`QR untuk bergabung ke room ${room.code}`}
                />
                <p>Scan QR dengan kamera, lalu masuk sebagai murid.</p>
                <a href={joinUrl}>Buka tautan bergabung</a>
              </div>
            </details>
          )}
          <button className="arena-logout" type="button" onClick={onLogout} disabled={logoutBusy}>
            {logoutBusy ? 'Keluar...' : 'Keluar'}
          </button>
        </div>
      </header>

      <div className="game-content">
        <section className="game-main">
          {room.waitingForStart || (!room.question && !room.finished) ? (
            <div className="question-board">
              <span className="game-kicker">{room.waitingForStart ? 'SESI SIAP' : 'MENUNGGU SOAL'}</span>
              <h1>{room.waitingForStart ? 'Tunggu sampai semua siap' : 'Permainan sedang berjalan'}</h1>
              <p>{room.waitingForStart
                ? `Bagikan kode ${room.code} kepada murid. Mereka dapat bergabung sekarang, lalu guru bisa memulai permainan.`
                : 'Terhubung ke sesi. Soal akan muncul setelah guru melanjutkan.'}</p>
              <p>{room.players.length} murid sudah bergabung.</p>
              {isHost && room.waitingForStart && (
                <button
                  className="arena-primary-button"
                  type="button"
                  onClick={onStartGame}
                  disabled={!room.questionCount}
                >
                  {isTerritoryGrid ? 'Mulai Rebut Sawah' : 'Mulai Speed Clash'}
                </button>
              )}
            </div>
          ) : room.finished ? (
            <div className="question-board finished-board">
              <span className="game-kicker">ARENA SELESAI</span>
              <h1>{isTerritoryGrid ? 'Papan sudah penuh!' : 'Permainan selesai!'}</h1>
              <p>{isTerritoryGrid ? 'Petak terbanyak menjadi pemenang. Ini hasil akhirnya:' : 'Terima kasih sudah ikut bermain. Ini hasil akhirnya:'}</p>
              {isTerritoryGrid && (
                <>
                  <p className="territory-winner-label">
                    {territoryWinners.length > 1
                      ? `Seri! ${territoryWinners.map((player) => player.name).join(' dan ')} sama-sama menguasai ${highestScore / 100} petak.`
                      : `${territoryWinners[0]?.name || 'Pemenang'} menang dengan ${highestScore / 100} petak.`}
                  </p>
                  <TerritoryBoard board={territory.board} players={room.players} disabled />
                </>
              )}
              <Leaderboard players={room.players} currentUserId={user.id} territory={isTerritoryGrid} />
              {!isHost && <AnswerReviewList answers={room.answerReview || []} />}
            </div>
          ) : isTerritoryGrid ? (
            <>
              <div className="question-board territory-question-board">
                <span className="game-kicker">{isHost ? 'GILIRAN MURID' : isMyTerritoryTurn ? 'GILIRANMU' : 'TUNGGU GILIRAN'}</span>
                <h1>{isHost || isMyTerritoryTurn ? room.question?.prompt : `Giliran ${territory?.currentPlayerName || 'murid berikutnya'}`}</h1>
                <p>{isHost
                  ? `${territory?.currentPlayerName || 'Belum ada murid'} sedang memilih petak dan menjawab.`
                  : isMyTerritoryTurn
                    ? selectedCell === null ? 'Pilih satu petak kosong di papan, lalu jawab pertanyaan.' : `Petak ${selectedCell + 1} dipilih. Pilih jawabanmu!`
                    : 'Kamu bisa bermain saat giliranmu tiba.'}</p>
                {territory?.lastTurn && (
                  <p className={`territory-turn-result${territory.lastTurn.correct ? ' is-correct' : ''}`}>
                    {territory.lastTurn.skipped
                      ? `Giliran ${territory.lastTurn.playerName} dilewati.`
                      : territory.lastTurn.correct
                        ? `${territory.lastTurn.playerName} berhasil merebut petak ${territory.lastTurn.cell + 1}!`
                        : `${territory.lastTurn.playerName} belum berhasil. Petak menjadi netral.`}
                  </p>
                )}
                {!isHost && isMyTerritoryTurn && secondsLeft === 0 && (
                  <p className="answer-confirmation">Waktu habis. Minta guru melewati giliran.</p>
                )}
              </div>
              <TerritoryBoard
                board={territory?.board || Array(25).fill(null)}
                players={room.players}
                selectedCell={selectedCell}
                disabled={isHost || !isMyTerritoryTurn || secondsLeft === 0}
                onSelectCell={onSelectCell}
              />
              {(isHost || isMyTerritoryTurn) && (
                <div className="answer-grid">
                  {room.question?.options.map((option, index) => (
                    <button
                      className={`answer-option answer-color-${index}`}
                      key={option.id}
                      type="button"
                      disabled={isHost || !isMyTerritoryTurn || selectedCell === null || secondsLeft === 0}
                      onClick={() => onClaimTerritory(option.id)}
                    >
                      <span>{option.id.toUpperCase()}</span>
                      <strong>{option.label}</strong>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="question-board">
                <span className="game-kicker">{isHost ? 'TAMPILAN GURU' : 'PILIH JAWABANMU'}</span>
                <h1>{room.question?.prompt}</h1>
                {isHost && <p className="host-hint">Tampilkan pertanyaan ini di layar kelasmu.</p>}
                {!isHost && room.yourAnswer && (
                  <p className="answer-confirmation">Jawabanmu tersimpan. Pilih jawaban lain jika ingin mengubahnya.</p>
                )}
                {!isHost && !room.yourAnswer && secondsLeft === 0 && (
                  <p className="answer-confirmation">Waktu menjawab habis. Tunggu soal berikutnya.</p>
                )}
                {!isHost && room.answerResult && (
                  <div className={`answer-confirmation${room.answerResult.benar ? ' is-correct' : ' is-incorrect'}`} role="status">
                    <strong>{!room.answerResult.dijawab
                      ? 'Kamu belum mengirim jawaban.'
                      : room.answerResult.benar ? 'Jawabanmu benar.' : 'Jawabanmu belum tepat.'}</strong>
                    <span> Jawaban: {room.answerResult.kunci}</span>
                    {room.answerResult.pembahasan && <p>{room.answerResult.pembahasan}</p>}
                  </div>
                )}
                {isHost && room.live && room.revealed && room.question.correctOption && (
                  <div className="answer-confirmation" role="status">
                    <strong>Jawaban benar: {room.question.correctOption}</strong>
                    {room.question.explanation && <p>{room.question.explanation}</p>}
                  </div>
                )}
              </div>
              <div className="answer-grid">
                {!isHost && room.question?.type === 'isian' && (
                  <label className="answer-written-field">
                    Jawabanmu
                    <input
                      value={writtenAnswer}
                      onChange={(event) => onWrittenAnswerChange(event.target.value)}
                      disabled={Boolean(room.yourAnswer) || secondsLeft === 0 || room.revealed}
                      maxLength={500}
                    />
                  </label>
                )}
                {room.question?.options.map((option, index) => (
                  <button
                    className={`answer-option answer-color-${index}${room.yourAnswer === option.id ? ' answer-selected' : ''}`}
                    key={option.id}
                    type="button"
                    disabled={isHost || secondsLeft === 0 || Boolean(room.yourAnswer) || room.revealed}
                    onClick={() => onAnswer(option.id)}
                  >
                    <span>{option.id.toUpperCase()}</span>
                    <strong>{option.label}</strong>
                  </button>
                ))}
              </div>
              {!isHost && room.question?.type === 'isian' && (
                <button
                  className="arena-primary-button"
                  type="button"
                  disabled={!writtenAnswer.trim() || Boolean(room.yourAnswer) || secondsLeft === 0 || room.revealed}
                  onClick={() => onAnswer(writtenAnswer.trim())}
                >
                  Kirim jawaban
                </button>
              )}
            </>
          )}
          {error && <p className="arena-error" role="alert">{error}</p>}
          <div className="game-actions">
            <button className="arena-secondary-button" type="button" onClick={onReturn}>
              {onExit ? 'Kembali ke dashboard guru' : 'Kembali ke beranda'}
            </button>
            {isHost && room.live && room.question && !room.finished && (
              isTerritoryGrid ? (
                <button
                  className="arena-primary-button"
                  type="button"
                  onClick={() => onChangeQuestion('next')}
                  disabled={advancingQuestion || !room.players.length}
                >
                  Lewati giliran <span aria-hidden="true">→</span>
                </button>
              ) : !room.revealed ? (
                <button className="arena-primary-button" type="button" onClick={onRevealAnswer} disabled={advancingQuestion}>
                  Buka jawaban
                </button>
              ) : (
                <button className="arena-primary-button" type="button" onClick={() => onChangeQuestion('next')} disabled={advancingQuestion}>
                  {room.currentQuestion + 1 === room.questionCount ? 'Akhiri permainan' : 'Soal berikutnya'}
                </button>
              )
            )}
            {!room.live && (isHost || canStudentAdvance) && !room.finished && (
              <>
                {!isTerritoryGrid && room.currentQuestion > 0 && (
                  <button
                    className="arena-secondary-button"
                    type="button"
                    onClick={() => onChangeQuestion('previous')}
                    disabled={advancingQuestion}
                  >
                    ← Soal sebelumnya
                  </button>
                )}
                <button
                  className="arena-primary-button"
                  type="button"
                  onClick={() => onChangeQuestion('next')}
                  disabled={advancingQuestion || (isHost && isTerritoryGrid && !territory?.turnCount)}
                >
                  {isTerritoryGrid
                    ? 'Lewati giliran'
                    : room.currentQuestion + 1 === room.questionCount
                      ? isHost ? 'Akhiri permainan' : 'Selesaikan permainan'
                      : 'Soal berikutnya'}
                  <span aria-hidden="true">→</span>
                </button>
              </>
            )}
            {!room.live && !isHost && !isTerritoryGrid && room.currentQuestion > 0 && !canStudentAdvance && !room.finished && (
              <button
                className="arena-secondary-button"
                type="button"
                onClick={() => onChangeQuestion('previous')}
                disabled={advancingQuestion}
              >
                ← Soal sebelumnya
              </button>
            )}
          </div>
        </section>

        <aside className="game-sidebar">
          <section className="timer-card">
            <span>{isTerritoryGrid
              ? isMyTerritoryTurn && !isHost ? 'SISA WAKTU' : 'GILIRAN SEKARANG'
              : isHost ? 'PESERTA MENJAWAB' : 'SISA WAKTU'}</span>
            <strong className={secondsLeft <= 8 && !isHost && (!isTerritoryGrid || isMyTerritoryTurn) ? 'timer-urgent' : ''}>
              {isTerritoryGrid && !isMyTerritoryTurn
                ? territory?.currentPlayerName || 'Menunggu'
                : isHost ? `${answeredCount}/${room.players.length}` : secondsLeft}
            </strong>
            <small>{isTerritoryGrid && !isMyTerritoryTurn ? 'pemain' : isHost ? 'murid' : 'detik'}</small>
            <div className="timer-progress"><span style={{ width: `${isTerritoryGrid
              ? ((territory?.filledCount || 0) / 25) * 100
              : isHost ? (room.players.length ? (answeredCount / room.players.length) * 100 : 0)
                : (secondsLeft / (room.durationSeconds || 30)) * 100}%` }} /></div>
            <p>{isTerritoryGrid
              ? `${territory?.filledCount || 0} dari 25 petak terisi`
              : isHost ? `${answeredCount} dari ${room.players.length} murid sudah menjawab`
                : `Soal ${room.currentQuestion + 1} dari ${room.questionCount}`}</p>
          </section>
          <section className="leaderboard-card">
            <div className="sidebar-card-title"><span>Papan peringkat</span><span>{isTerritoryGrid ? 'PETAK' : 'SKOR'}</span></div>
            <Leaderboard players={room.players} currentUserId={user.id} territory={isTerritoryGrid} />
            {room.players.length === 0 && <p className="empty-players">Belum ada murid bergabung.</p>}
          </section>
          {!isHost && currentPlayer && (
            <p className="your-score">{isTerritoryGrid ? 'Petak kamu' : 'Skor kamu'} <strong>{isTerritoryGrid ? currentPlayer.capturedTiles : currentPlayer.score}</strong></p>
          )}
        </aside>
      </div>
      <p className="arena-footer">Masuk sebagai {user.role.toLowerCase()} · {user.name}</p>
    </main>
  )
}
