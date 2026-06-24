function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function mergeComment(existing, sentence, prefix) {
  const current = existing || ''
  const segmentPattern = new RegExp('(^|\\s)' + escapeRegExp(prefix) + ':[^.]*\\.')
  const match = current.match(segmentPattern)

  if (match) {
    const replaced = current.replace(segmentPattern, match[1] + sentence)
    if (replaced === current) return { text: current, action: 'unchanged' }
    return { text: replaced, action: 'replaced' }
  }

  if (current.trim() === '') return { text: sentence, action: 'appended' }
  return { text: `${current} ${sentence}`, action: 'appended' }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { mergeComment }
