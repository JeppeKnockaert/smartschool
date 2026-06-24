function formatScore(raw) {
  if (raw === null || raw === undefined) return null
  const text = String(raw).trim()
  if (text === '') return null
  const value = Number(text)
  if (!Number.isFinite(value)) return null
  if (Number.isInteger(value)) return String(value)
  return String(value).replace('.', ',')
}

function buildSentence(prefix, segments) {
  const parts = []
  for (const segment of segments) {
    const formatted = formatScore(segment.score)
    if (formatted === null) continue
    parts.push(`${segment.label} ${formatted}/${segment.max}`)
  }
  if (parts.length === 0) return null
  return `${prefix}: ${parts.join('; ')}.`
}

if (typeof module !== 'undefined' && module.exports) module.exports = { formatScore, buildSentence }
