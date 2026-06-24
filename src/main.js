async function runScoreSentences() {
  const context = readContext()
  const columns = getColumns()
  if (columns.length === 0) {
    window.alert('Geen totaalkolommen (cumulate) gevonden voor deze periode.')
    return
  }
  const cells = extractScoreCells()
  const pupilList = readPupils()
  const scoreModel = buildScoreModel(cells, columns, pupilList)
  if (scoreModel.length === 0) {
    window.alert('Geen scores gevonden. Open de Evaluaties-weergave van de periode (met de oranje totaalkolommen) en klik dan opnieuw.')
    return
  }

  const reportID = context.reportID
  if (!reportID) {
    window.alert('Geen rapport gevonden om commentaar in te schrijven.')
    return
  }
  const existingComments = await getReportComments(reportID)

  const pupils = []
  for (const entry of scoreModel) {
    if (!existingComments.has(entry.pupilID)) continue
    const sentence = buildSentence(context.prefix, entry.segments)
    if (sentence === null) continue
    const existingText = existingComments.get(entry.pupilID)
    const merged = mergeComment(existingText, sentence, context.prefix)
    if (merged.action === 'unchanged') continue
    pupils.push({
      pupilID: entry.pupilID,
      name: entry.name,
      existingText,
      result: merged.text,
      action: merged.action,
    })
  }

  if (pupils.length === 0) {
    window.alert('Niets te doen: alle commentaren zijn al bijgewerkt.')
    return
  }

  await runReviewStepper({
    pupils,
    reportName: context.reportName,
    onApprove: pupil => saveComment(reportID, pupil.pupilID, pupil.result),
  })
}

mountPanel({ onRun: runScoreSentences })
