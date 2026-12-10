export default function Leaderboard({ players, currentUserId, territory = false }) {
  if (players.length === 0) return null

  return (
    <ol className="leaderboard-list">
      {players.slice(0, 5).map((player, index) => (
        <li className={String(player.id) === String(currentUserId) ? 'leaderboard-me' : ''} key={player.id}>
          <span className="leader-rank">{index + 1}</span>
          <span className="leader-name">{player.name}{String(player.id) === String(currentUserId) ? ' (kamu)' : ''}</span>
          <strong>{territory ? player.capturedTiles : player.score}</strong>
        </li>
      ))}
    </ol>
  )
}
