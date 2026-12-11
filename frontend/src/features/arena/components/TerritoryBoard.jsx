export default function TerritoryBoard({
  board,
  players,
  selectedCell = null,
  disabled = true,
  onSelectCell,
}) {
  const playerById = new Map(players.map((player) => [player.id, player]))

  return (
    <div className="territory-board-wrap">
      <div className="territory-board" role="group" aria-label="Papan Territory Grid 5 kali 5">
        {board.map((ownerId, index) => {
          const owner = ownerId && ownerId !== 'neutral' ? playerById.get(ownerId) : null
          const ownerIndex = owner ? players.findIndex((player) => player.id === owner.id) : -1
          const stateClass = owner
            ? `is-owned territory-owner-${ownerIndex % 6}`
            : ownerId === 'neutral' ? 'is-neutral' : 'is-empty'
          const className = `territory-cell ${stateClass}${selectedCell === index ? ' is-selected' : ''}`
          const label = owner
            ? `Petak ${index + 1}, dikuasai ${owner.name}`
            : ownerId === 'neutral'
              ? `Petak ${index + 1}, netral`
              : `Petak ${index + 1}, tersedia`

          return (
            <button
              className={className}
              key={index}
              type="button"
              aria-label={label}
              aria-pressed={selectedCell === index}
              disabled={disabled || ownerId !== null}
              onClick={() => onSelectCell?.(index)}
            >
              <span>{owner ? owner.name.slice(0, 1).toUpperCase() : ownerId === 'neutral' ? '×' : index + 1}</span>
            </button>
          )
        })}
      </div>
      <div className="territory-board-legend" aria-label="Warna pemain">
        {players.map((player, index) => (
          <span key={player.id}>
            <i className={`territory-legend-dot territory-owner-${index % 6}`} />
            {player.name}
          </span>
        ))}
        {board.some((cell) => cell === 'neutral') && (
          <span><i className="territory-legend-dot is-neutral" />Netral</span>
        )}
      </div>
    </div>
  )
}
