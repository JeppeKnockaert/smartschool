function formatScore(raw) {
  if (raw === null || raw === undefined) return null
  const text = String(raw).trim()
  if (text === '') return null
  const value = Number(text)
  if (!Number.isFinite(value)) return null
  if (Number.isInteger(value)) return String(value)
  return String(value).replace('.', ',')
}

if (typeof module !== 'undefined' && module.exports) module.exports = { formatScore }
