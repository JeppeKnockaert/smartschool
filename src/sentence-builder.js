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

const DEFAULT_CLAUSE_PATTERN = '⟨naam⟩ ⟨score⟩/⟨max⟩'
const DEFAULT_SEPARATOR = '; '
const DEFAULT_TERMINATOR = '.'

function renderTemplate(config, segments) {
  const names = config.names || {}
  const clauses = []
  for (const segment of segments) {
    const formatted = formatScore(segment.score)
    if (formatted === null) continue
    const name = names[String(segment.refID)] || segment.label
    const clause = config.clausePattern
      .split('⟨naam⟩').join(name)
      .split('⟨score⟩').join(formatted)
      .split('⟨max⟩').join(String(segment.max))
    clauses.push(clause)
  }
  if (clauses.length === 0) return null
  return config.prefix + clauses.join(config.separator) + config.terminator
}

if (typeof module !== 'undefined' && module.exports) module.exports = { formatScore, buildSentence, renderTemplate, DEFAULT_CLAUSE_PATTERN, DEFAULT_SEPARATOR, DEFAULT_TERMINATOR }
