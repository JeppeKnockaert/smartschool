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
  const pupils = buildReviewList({
    pupils: pupilList,
    scoreModel,
    existingComments,
    prefix: context.prefix,
  })

  if (pupils.length === 0) {
    window.alert('Geen leerlingen van dit rapport gevonden.')
    return
  }

  await runBulkEditor({
    pupils,
    reportName: context.reportName,
    onSave: (pupil, text) => saveComment(reportID, pupil.pupilID, text),
  })
}

mountPanel({ onRun: runScoreSentences })
