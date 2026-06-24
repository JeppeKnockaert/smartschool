function getGbc() {
  const gbc = window.skore && window.skore.gbc
  if (!gbc) throw new Error('Skore gradebook not found (open a class first)')
  return gbc
}

function deferredToPromise(deferred) {
  return new Promise((resolve, reject) => {
    let settled = false
    deferred.addCallback(result => { settled = true; resolve(result) })
    if (deferred.addErrback) deferred.addErrback(error => { settled = true; reject(error) })
    window.setTimeout(() => {
      if (!settled) reject(new Error('Geen antwoord van Smartschool (time-out)'))
    }, 20000)
  })
}

function currentReport(gbc) {
  const reportAtTab = gbc.reports[gbc.currentReportTab]
  if (reportAtTab) return reportAtTab
  const openReport = gbc.reports.find(report => report.open === 1 || report.open === '1')
  if (openReport) return openReport
  return gbc.reports[gbc.reports.length - 1]
}

function readContext() {
  const gbc = getGbc()
  const period = gbc.periods[gbc.currentPeriodTab]
  return {
    prefix: period.name,
    classID: gbc.pathIds[2],
    courseID: String(gbc.data[0].courseID),
    userID: gbc.userID,
    pathIds: gbc.pathIds,
    reports: gbc.reports.map(report => ({ id: String(report.id), name: report.name })),
    reportID: String(currentReport(gbc).id),
    reportName: currentReport(gbc).name,
  }
}

function getColumns() {
  return includedColumns(getGbc().evaluations)
}

function getFrameDocument() {
  return document
}

function extractScoreCells() {
  const cells = []
  const nodes = getFrameDocument().querySelectorAll('.cell[col][row^="pupil_"]')
  for (const node of nodes) {
    const pupilMatch = node.getAttribute('row').match(/^pupil_(\d+)_/)
    if (!pupilMatch) continue
    const valueNode = node.querySelector('.gbc')
    if (!valueNode) continue
    const raw = valueNode.getAttribute('raw')
    if (raw === null || raw.trim() === '') continue
    cells.push({ refID: node.getAttribute('col'), pupilID: pupilMatch[1], raw })
  }
  return cells
}

function readPupils() {
  const seen = new Map()
  const nodes = getFrameDocument().querySelectorAll('.cell[col="0"][row^="pupil_"]')
  for (const node of nodes) {
    const pupilMatch = node.getAttribute('row').match(/^pupil_(\d+)_/)
    if (!pupilMatch) continue
    const text = node.textContent.trim()
    if (!/[A-Za-z]{2,},/.test(text)) continue
    const name = text.replace(/^\s*(\d+\.|-)\s*/, '').trim()
    if (!seen.has(pupilMatch[1])) seen.set(pupilMatch[1], name)
  }
  return [...seen.entries()].map(([pupilID, name]) => ({ pupilID, name }))
}

function htmlToText(html) {
  const holder = getFrameDocument().createElement('div')
  holder.innerHTML = html
  const info = holder.querySelector('.gbinfo')
  return (info ? info.textContent : holder.textContent).trim()
}

async function getReportComments(reportID) {
  const gbc = getGbc()
  const context = readContext()
  const response = await deferredToPromise(
    gbc.rpc.getReportsResults(gbc.pathIds, [context.courseID], reportID, gbc.userID),
  )
  const stream = (response && response.results && response.results.stream) || []
  const comments = new Map()
  for (const cell of selectInfoCells(stream, context.courseID)) {
    comments.set(cell.pupilID, htmlToText(cell.html))
  }
  return comments
}

function saveComment(reportID, pupilID, text) {
  const gbc = getGbc()
  const context = readContext()
  const commentRpc = new window.skore.rpc.RpcService('/modules/Skore/backend/gradebook/commenteditorRpc.php')
  const controller = window.skore.rpc && window.skore.rpc.controller
  const savedTimelimit = controller ? controller.timelimit : undefined
  if (controller) controller.timelimit = { key: 'report', id: reportID }
  const send = commentRpc.saveComment || commentRpc.generateMethod('saveComment')
  const saved = deferredToPromise(
    send.call(commentRpc, reportID, context.classID, pupilID, context.courseID, text, gbc.pathIds),
  )
  return saved.finally(() => { if (controller) controller.timelimit = savedTimelimit })
}
