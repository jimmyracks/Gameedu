import * as practiceService from '../../services/mobile/practice.service.js'
import { invalid, parseId, sendData } from '../../routes/response.js'

export async function list(req, res) {
  return sendData(res, await practiceService.listAvailable(req.siswa.id))
}

export async function start(req, res) {
  const kuisId = parseId(req.params.kuisId)
  if (!kuisId) return invalid(res, 'ID kuis tidak valid.')
  return sendData(res, await practiceService.start(req.siswa.id, kuisId), 'Latihan dimulai', 201)
}

export async function submitAnswer(req, res) {
  const latihanId = parseId(req.params.id)
  if (!latihanId) return invalid(res, 'ID percobaan tidak valid.')
  const body = req.body || {}
  const soalId = parseId(body.soalId)
  if (!soalId) return invalid(res, 'ID soal tidak valid.')

  return sendData(res, await practiceService.submitAnswer(req.siswa.id, latihanId, {
    soalId,
    waktuMs: Number(body.waktuMs),
    yakin: body.yakin ?? body.tingkatKeyakinan,
    isian: body.isian,
    optionId: parseId(body.opsiId) || 0,
    letter: typeof body.opsi === 'string' ? body.opsi.toUpperCase() : '',
  }), 'Jawaban diterima', 201)
}

export async function result(req, res) {
  const latihanId = parseId(req.params.id)
  if (!latihanId) return invalid(res, 'ID percobaan tidak valid.')
  return sendData(res, await practiceService.getResult(req.siswa.id, latihanId))
}
