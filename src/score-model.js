function includedColumns(evaluations) {
  const columns = []
  for (const evaluation of evaluations) {
    if (evaluation.cumulate !== '1') continue
    columns.push({
      refID: String(evaluation.refID),
      colID: evaluation.colID,
      label: evaluation.short,
      max: evaluation.max,
    })
  }
  return columns
}

function buildScoreModel(cells, columns, pupils) {
  const scoresByPupil = new Map()
  for (const cell of cells) {
    if (!scoresByPupil.has(String(cell.pupilID))) scoresByPupil.set(String(cell.pupilID), new Map())
    scoresByPupil.get(String(cell.pupilID)).set(String(cell.refID), cell.raw)
  }

  const model = []
  for (const pupil of pupils) {
    const pupilScores = scoresByPupil.get(String(pupil.pupilID))
    if (!pupilScores) continue
    const segments = []
    for (const column of columns) {
      if (!pupilScores.has(column.refID)) continue
      segments.push({ refID: column.refID, label: column.label, score: pupilScores.get(column.refID), max: column.max })
    }
    if (segments.length === 0) continue
    model.push({ pupilID: pupil.pupilID, name: pupil.name, segments })
  }
  return model
}

if (typeof module !== 'undefined' && module.exports) module.exports = { includedColumns, buildScoreModel }
