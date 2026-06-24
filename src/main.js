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
    const message = cells.length > 0
      ? 'Geen scores gevonden voor deze kolommen. De weergave en de gegevens lopen mogelijk niet gelijk — ververs de pagina (F5) en probeer opnieuw.'
      : 'Geen scores gevonden. Open de Evaluaties-weergave van de periode (met de oranje totaalkolommen) en klik dan opnieuw.'
    window.alert(message)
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
    pupils.push({
      pupilID: entry.pupilID,
      name: entry.name,
      existingText,
      result: merged.text,
      action: merged.action,
    })
  }

  if (pupils.length === 0) {
    window.alert('Geen leerlingen met scores gevonden voor deze periode.')
    return
  }

  await runReviewStepper({
    pupils,
    reportName: context.reportName,
    onApprove: pupil => saveComment(reportID, pupil.pupilID, pupil.result),
  })
}

mountPanel({ onRun: runScoreSentences })
