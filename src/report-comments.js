function selectInfoCells(stream, courseID) {
  const infoColumn = courseID + '_info'
  const cells = []
  for (const cell of stream) {
    if (String(cell.c) !== infoColumn) continue
    const match = String(cell.r).match(/^pupil_(\d+)_(\d+)$/)
    if (!match) continue
    cells.push({ pupilID: match[1], classID: match[2], html: String(cell.v) })
  }
  return cells
}

if (typeof module !== 'undefined' && module.exports) module.exports = { selectInfoCells }
