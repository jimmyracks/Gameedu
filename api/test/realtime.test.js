import assert from 'node:assert/strict'
import { test } from 'node:test'
import { publicQuestion } from '../src/realtime/handlers.js'
import {
  advanceTerritoryTurn,
  buildTerritoryPayload,
  cellToPosition,
  parseCellInput,
  positionToCell,
} from '../src/realtime/territory.js'

test('written questions do not expose their stored answer option', () => {
  const question = publicQuestion(
    { id: 8, tipe: 'isian', teks: 'Apa ibu kota Indonesia?', durasi_detik: 30 },
    [{ huruf: 'A', teks: 'Jakarta' }],
    0,
    { questionShownAt: 1234, revealed: false },
  )

  assert.equal(question.tipe, 'isian')
  assert.deepEqual(question.opsi, [])
  assert.equal(question.mulaiAt, 1234)
  assert.equal(question.jawabanDibuka, false)
})

test('territory cell coordinates convert consistently between index and 5x5 grid', () => {
  assert.deepEqual(cellToPosition(0), { baris: 1, kolom: 1 })
  assert.deepEqual(cellToPosition(12), { baris: 3, kolom: 3 })
  assert.equal(positionToCell(5, 5), 24)
  assert.equal(parseCellInput({ cell: 7 }), 7)
  assert.equal(parseCellInput({ baris: 2, kolom: 3 }), 7)
  assert.equal(parseCellInput({ cell: 25 }), null)
  assert.equal(parseCellInput({ baris: 0, kolom: 1 }), null)
})

test('buildTerritoryPayload maps owned, neutral, and empty cells and advances turns', () => {
  const players = [
    { id: '11', name: 'Budi', team: 'A', score: 100 },
    { id: '12', name: 'Siti', team: 'B', score: 0 },
  ]
  const state = {
    turnIndex: 0,
    turnOrder: ['11', '12'],
    currentPlayerId: '11',
    index: 0,
    lastTurn: null,
  }
  const rows = [
    { baris: 1, kolom: 1, nilai: 100, tim_pemilik: 'A', pemilik_siswa_id: 11, status: 'dikuasai' },
    { baris: 1, kolom: 2, nilai: 100, tim_pemilik: null, pemilik_siswa_id: null, status: 'netral' },
  ]

  const payload = buildTerritoryPayload(rows, state, players)
  assert.equal(payload.board[0], '11')
  assert.equal(payload.board[1], 'neutral')
  assert.equal(payload.board[2], null)
  assert.equal(payload.filledCount, 2)
  assert.equal(payload.capturedCount, 1)
  assert.equal(payload.currentPlayerName, 'Budi')
  assert.equal(payload.timGiliran, 'A')

  const next = advanceTerritoryTurn(state, [101, 102])
  assert.equal(next.turnIndex, 1)
  assert.equal(next.index, 1)
  assert.equal(next.currentPlayerId, '12')
})
