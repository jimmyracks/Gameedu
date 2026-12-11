export function sendData(res, data, pesan = 'Berhasil', status = 200) {
  return res.status(status).json({ data, pesan })
}

export function invalid(res, pesan) {
  return sendData(res, null, pesan, 400)
}

export function parseId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) return null
  const id = Number(value)
  return Number.isSafeInteger(id) ? id : null
}

export function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) return `${label} wajib diisi.`
  return null
}

export function normalizeChoiceOptions(value, allowEmpty = false) {
  if (!Array.isArray(value)) return allowEmpty && value === undefined ? [] : null
  const options = value.map((option, index) => ({
    huruf: String(option.huruf || String.fromCharCode(65 + index)).toUpperCase(),
    teks: typeof option.teks === 'string' ? option.teks.trim() : '',
    isKunci: Boolean(option.kunci ?? option.isKunci),
  }))

  if (options.some((option) => !['A', 'B', 'C', 'D'].includes(option.huruf) || !option.teks)) {
    return null
  }
  if (new Set(options.map((option) => option.huruf)).size !== options.length) return null
  return options
}
