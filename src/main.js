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
  const savedRenames = readRenames()
  const nameRows = resolveDefaultNames(columns, savedRenames, context.classID, context.courseID)
  const template = {
    prefix: context.prefix + ': ',
    clausePattern: DEFAULT_CLAUSE_PATTERN,
    separator: DEFAULT_SEPARATOR,
    terminator: DEFAULT_TERMINATOR,
    names: Object.fromEntries(nameRows.map(row => [row.refID, row.name])),
  }
  const buildRows = activeTemplate => buildReviewList({
    pupils: pupilList,
    scoreModel,
    existingComments,
    template: activeTemplate,
    mergePrefix: context.prefix,
  })

  const pupils = buildRows(template)
  if (pupils.length === 0) {
    window.alert('Geen leerlingen van dit rapport gevonden.')
    return
  }

  const scoredPupilIDs = new Set(pupils.filter(row => row.action !== 'noscore').map(row => row.pupilID))
  const sampleEntry = scoreModel.find(entry => scoredPupilIDs.has(String(entry.pupilID)))
  const sampleSegments = sampleEntry ? sampleEntry.segments : []

  await runBulkEditor({
    pupils,
    reportName: context.reportName,
    columns: nameRows,
    defaultTemplate: template,
    sampleSegments,
    onSave: (pupil, text) => saveComment(reportID, pupil.pupilID, text).then(saved => {
      existingComments.set(String(pupil.pupilID), text)
      return saved
    }),
    onApplyTemplate: activeTemplate => buildRows(activeTemplate),
    onPin: (short, renamed) => saveRename(context.classID, context.courseID, short, renamed),
    onForget: short => forgetRename(context.classID, context.courseID, short),
  })
}

mountPanel({ onRun: runScoreSentences })
