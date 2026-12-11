export const BOARD_SIZE = 5
export const TOTAL_CELLS = BOARD_SIZE * BOARD_SIZE
export const DEFAULT_TILE_VALUE = 100

export function cellToPosition(cell) {
  return {
    baris: Math.floor(cell / BOARD_SIZE) + 1,
    kolom: (cell % BOARD_SIZE) + 1,
  }
}

export function positionToCell(baris, kolom) {
  return (baris - 1) * BOARD_SIZE + (kolom - 1)
}

export function parseCellInput(payload = {}) {
  if (payload.cell !== undefined && payload.cell !== null) {
    const cell = Number(payload.cell)
    return Number.isInteger(cell) && cell >= 0 && cell < TOTAL_CELLS ? cell : null
  }
  const baris = Number(payload.baris)
  const kolom = Number(payload.kolom)
  if (
    Number.isInteger(baris) && baris >= 1 && baris <= BOARD_SIZE
    && Number.isInteger(kolom) && kolom >= 1 && kolom <= BOARD_SIZE
  ) {
    return positionToCell(baris, kolom)
  }
  return null
}

export function buildTerritoryPayload(rows, state, players = []) {
  const board = Array(TOTAL_CELLS).fill(null)
  const petak = []

  for (const row of rows) {
    const cell = positionToCell(Number(row.baris), Number(row.kolom))
    const status = row.status || (row.tim_pemilik ? 'dikuasai' : 'kosong')
    const ownerId = row.pemilik_siswa_id ? String(row.pemilik_siswa_id) : null
    if (status === 'netral') {
      board[cell] = 'neutral'
    } else if (status === 'dikuasai' && ownerId) {
      board[cell] = ownerId
    }
    petak.push({
      cell,
      baris: Number(row.baris),
      kolom: Number(row.kolom),
      nilai: Number(row.nilai || DEFAULT_TILE_VALUE),
      timPemilik: row.tim_pemilik || null,
      pemilikSiswaId: ownerId,
      status,
    })
  }

  const currentPlayer = players.find((player) => String(player.id) === String(state.currentPlayerId)) || null
  const filledCount = board.filter(Boolean).length
  const capturedCount = board.filter((tile) => tile && tile !== 'neutral').length

  return {
    board,
    petak,
    boardSize: BOARD_SIZE,
    turnIndex: state.turnIndex || 0,
    turnCount: state.turnOrder?.length || 0,
    currentPlayerId: state.currentPlayerId ? String(state.currentPlayerId) : null,
    currentPlayerName: currentPlayer?.name || currentPlayer?.nama || null,
    timGiliran: currentPlayer?.team || currentPlayer?.tim || null,
    filledCount,
    capturedCount,
    lastTurn: state.lastTurn || null,
  }
}

export function advanceTerritoryTurn(state, questionIds) {
  const turnIndex = (state.turnIndex || 0) + 1
  const nextIndex = (state.index + 1) % questionIds.length
  const turnOrder = state.turnOrder || []
  const currentPlayerId = turnOrder.length
    ? String(turnOrder[turnIndex % turnOrder.length])
    : null

  return {
    ...state,
    turnIndex,
    index: nextIndex,
    currentPlayerId,
  }
}
