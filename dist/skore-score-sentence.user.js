// ==UserScript==
// @name         Skore score sentence
// @namespace    https://github.com/jeppeknockaert/smartschool
// @version      0.1.0
// @description  Append per-skill score sentences to Skore Vakcommentaar
// @match        https://*.smartschool.be/modules/Skore/gradebook.php*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
'use strict'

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

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function mergeComment(existing, sentence, prefix) {
  const current = existing || ''
  const segmentPattern = new RegExp(escapeRegExp(prefix) + ':[^.]*\\.')

  if (segmentPattern.test(current)) {
    const replaced = current.replace(segmentPattern, sentence)
    if (replaced === current) return { text: current, action: 'unchanged' }
    return { text: replaced, action: 'replaced' }
  }

  if (current.trim() === '') return { text: sentence, action: 'appended' }
  return { text: `${current} ${sentence}`, action: 'appended' }
}

function includedColumns(evaluations) {
  const columns = []
  for (const evaluation of evaluations) {
    if (evaluation.cumulate !== '1') continue
    columns.push({
      evaluationID: String(evaluation.evaluationID),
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
    if (!scoresByPupil.has(cell.pupilID)) scoresByPupil.set(cell.pupilID, new Map())
    scoresByPupil.get(cell.pupilID).set(String(cell.evaluationID), cell.raw)
  }

  const model = []
  for (const pupil of pupils) {
    const pupilScores = scoresByPupil.get(pupil.pupilID)
    if (!pupilScores) continue
    const segments = []
    for (const column of columns) {
      if (!pupilScores.has(column.evaluationID)) continue
      segments.push({ label: column.label, score: pupilScores.get(column.evaluationID), max: column.max })
    }
    if (segments.length === 0) continue
    model.push({ pupilID: pupil.pupilID, name: pupil.name, segments })
  }
  return model
}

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

function getGbc() {
  const gbc = window.skore && window.skore.gbc
  if (!gbc) throw new Error('Skore gradebook not found (open a class first)')
  return gbc
}

function deferredToPromise(deferred) {
  return new Promise((resolve, reject) => {
    deferred.addCallback(result => resolve(result))
    if (deferred.addErrback) deferred.addErrback(error => reject(error))
  })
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
    cells.push({ evaluationID: node.getAttribute('col'), pupilID: pupilMatch[1], raw })
  }
  return cells
}

function readPupils() {
  const seen = new Map()
  const nodes = getFrameDocument().querySelectorAll('.cell[row^="pupil_"]')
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
  const send = gbc.rpc.saveComment || gbc.rpc.generateMethod('saveComment')
  return deferredToPromise(
    send.call(gbc.rpc, reportID, context.classID, pupilID, context.courseID, text, gbc.pathIds),
  )
}

})()
