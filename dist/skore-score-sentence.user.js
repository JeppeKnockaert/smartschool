// ==UserScript==
// @name         Skore score sentence
// @namespace    https://github.com/JeppeKnockaert/smartschool
// @version      0.1.0
// @description  Append per-skill score sentences to Skore Vakcommentaar
// @match        https://*.smartschool.be/modules/Skore/gradebook.php*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/JeppeKnockaert/smartschool/main/dist/skore-score-sentence.user.js
// @downloadURL  https://raw.githubusercontent.com/JeppeKnockaert/smartschool/main/dist/skore-score-sentence.user.js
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
      segments.push({ label: column.label, score: pupilScores.get(column.refID), max: column.max })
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

function mountPanel(options) {
  if (document.getElementById('skore-score-launch')) return
  const button = document.createElement('button')
  button.id = 'skore-score-launch'
  button.textContent = 'Scores → Vakcommentaar'
  button.style.cssText =
    'position:fixed;right:16px;bottom:16px;z-index:99999;padding:8px 12px;' +
    'background:#e8590c;color:#fff;border:none;border-radius:4px;cursor:pointer;font:600 13px sans-serif'
  button.addEventListener('click', () => options.onRun())
  document.body.appendChild(button)
}

function runReviewStepper(options) {
  return new Promise(resolve => {
    const pupils = options.pupils
    const overlay = document.createElement('div')
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);' +
      'display:flex;align-items:center;justify-content:center;font:14px sans-serif'
    const card = document.createElement('div')
    card.style.cssText = 'background:#fff;max-width:640px;width:90%;padding:20px;border-radius:6px'
    overlay.appendChild(card)
    document.body.appendChild(overlay)

    const ACTION_LABELS = { appended: 'toegevoegd', replaced: 'bijgewerkt', unchanged: 'staat al ingevuld' }

    let index = 0
    const close = () => { overlay.remove(); resolve() }

    const renderDone = () => {
      card.innerHTML =
        '<h3>Klaar</h3><p>Alle leerlingen verwerkt.</p>' +
        '<button id="ssc-close" style="padding:6px 10px">Sluiten</button>'
      card.querySelector('#ssc-close').addEventListener('click', close)
    }

    const renderPupil = () => {
      if (index >= pupils.length) return renderDone()
      const pupil = pupils[index]
      const escape = value => String(value).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))
      card.innerHTML =
        `<h3>${escape(pupil.name)} <span style="color:#888">(${index + 1}/${pupils.length})</span></h3>` +
        `<p style="color:#888;margin:.2em 0">Rapport: ${escape(options.reportName || '')} · ${escape(ACTION_LABELS[pupil.action] || pupil.action)}</p>` +
        `<textarea id="ssc-text" style="width:100%;box-sizing:border-box;min-height:96px;margin:.4em 0;padding:8px;border:1px solid #ccc;border-radius:4px;font:inherit;resize:vertical">${escape(pupil.result)}</textarea>` +
        '<div style="margin-top:12px;display:flex;gap:8px">' +
        '<button id="ssc-approve" style="padding:6px 12px;background:#2f9e44;color:#fff;border:none;border-radius:4px">Toepassen</button>' +
        '<button id="ssc-skip" style="padding:6px 12px">Overslaan</button>' +
        '<button id="ssc-stop" style="padding:6px 12px;margin-left:auto">Stoppen</button>' +
        '</div><div id="ssc-status" style="margin-top:8px;color:#888"></div>'

      const advance = () => { index += 1; renderPupil() }
      card.querySelector('#ssc-skip').addEventListener('click', advance)
      card.querySelector('#ssc-stop').addEventListener('click', close)
      card.querySelector('#ssc-approve').addEventListener('click', async () => {
        const editedText = card.querySelector('#ssc-text').value
        card.querySelector('#ssc-status').textContent = 'Opslaan…'
        try {
          await options.onApprove({ ...pupil, result: editedText })
          advance()
        } catch (error) {
          card.querySelector('#ssc-status').textContent = 'Fout bij opslaan: ' + error
        }
      })
    }
    renderPupil()
  })
}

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

})()
