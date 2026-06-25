const { buildSentence } = (typeof module !== 'undefined') ? require('./sentence-builder.js') : {}
const { mergeComment } = (typeof module !== 'undefined') ? require('./comment-merger.js') : {}

function buildReviewList({ pupils, scoreModel, existingComments, prefix }) {
  const scoreByPupil = new Map(scoreModel.map(entry => [String(entry.pupilID), entry]))
  const rows = []
  for (const pupil of pupils) {
    const pupilID = String(pupil.pupilID)
    if (!existingComments.has(pupilID)) continue
    const existingText = existingComments.get(pupilID)
    const entry = scoreByPupil.get(pupilID)
    const sentence = entry ? buildSentence(prefix, entry.segments) : null
    if (sentence === null) {
      rows.push({ pupilID, name: pupil.name, existingText, result: existingText, action: 'noscore' })
      continue
    }
    const merged = mergeComment(existingText, sentence, prefix)
    rows.push({ pupilID, name: pupil.name, existingText, result: merged.text, action: merged.action })
  }
  return rows
}

if (typeof module !== 'undefined' && module.exports) module.exports = { buildReviewList }
