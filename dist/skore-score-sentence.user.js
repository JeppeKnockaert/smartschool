// ==UserScript==
// @name         Skore score sentence
// @namespace    https://github.com/JeppeKnockaert/smartschool
// @version      0.2.0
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

const DEFAULT_CLAUSE_PATTERN = '⟨naam⟩ ⟨score⟩/⟨max⟩'
const DEFAULT_SEPARATOR = '; '
const DEFAULT_TERMINATOR = '.'

function renderTemplate(config, segments) {
  const names = config.names || {}
  const clauses = []
  for (const segment of segments) {
    const formatted = formatScore(segment.score)
    if (formatted === null) continue
    const name = names[String(segment.refID)] || segment.label
    const clause = config.clausePattern
      .split('⟨naam⟩').join(name)
      .split('⟨score⟩').join(formatted)
      .split('⟨max⟩').join(String(segment.max))
    clauses.push(clause)
  }
  if (clauses.length === 0) return null
  return config.prefix + clauses.join(config.separator) + config.terminator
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
      segments.push({ refID: column.refID, label: column.label, score: pupilScores.get(column.refID), max: column.max })
    }
    if (segments.length === 0) continue
    model.push({ pupilID: pupil.pupilID, name: pupil.name, segments })
  }
  return model
}




function buildReviewList({ pupils, scoreModel, existingComments, template, mergePrefix }) {
  const scoreByPupil = new Map(scoreModel.map(entry => [String(entry.pupilID), entry]))
  const rows = []
  for (const pupil of pupils) {
    const pupilID = String(pupil.pupilID)
    if (!existingComments.has(pupilID)) continue
    const existingText = existingComments.get(pupilID)
    const entry = scoreByPupil.get(pupilID)
    const sentence = entry ? renderTemplate(template, entry.segments) : null
    if (sentence === null) {
      rows.push({ pupilID, name: pupil.name, existingText, result: existingText, action: 'noscore' })
      continue
    }
    const merged = mergeComment(existingText, sentence, mergePrefix)
    rows.push({ pupilID, name: pupil.name, existingText, result: merged.text, action: merged.action })
  }
  return rows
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

const RENAMES_STORAGE_KEY = 'skore-score-sentence:renames'

function renameKey(classID, courseID, short) {
  return `${classID}:${courseID}:${short}`
}

function resolveDefaultNames(columns, savedRenames, classID, courseID) {
  return columns.map(column => {
    const saved = savedRenames[renameKey(classID, courseID, column.label)]
    const pinned = saved !== undefined
    return {
      refID: column.refID,
      short: column.label,
      name: pinned ? saved : column.label,
      pinned,
      max: column.max,
    }
  })
}

function readRenames() {
  try {
    return JSON.parse(window.localStorage.getItem(RENAMES_STORAGE_KEY)) || {}
  } catch (error) {
    return {}
  }
}

function writeRenames(renames) {
  try {
    window.localStorage.setItem(RENAMES_STORAGE_KEY, JSON.stringify(renames))
  } catch (error) {
    return
  }
}

function saveRename(classID, courseID, short, renamed) {
  const renames = readRenames()
  renames[renameKey(classID, courseID, short)] = renamed
  writeRenames(renames)
}

function forgetRename(classID, courseID, short) {
  const renames = readRenames()
  delete renames[renameKey(classID, courseID, short)]
  writeRenames(renames)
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

const STATUS_LABELS = {
  appended: 'toegevoegd',
  replaced: 'bijgewerkt',
  unchanged: 'staat al ingevuld',
  noscore: 'geen scores',
}

function humanPause() {
  return new Promise(done => window.setTimeout(done, 400 + Math.floor(Math.random() * 600)))
}

function runBulkEditor(options) {
  return new Promise(resolve => {
    const pupils = options.pupils
    const overlay = document.createElement('div')
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);' +
      'display:flex;align-items:center;justify-content:center;font:14px sans-serif'
    const card = document.createElement('div')
    card.style.cssText =
      'background:#fff;max-width:760px;width:92%;max-height:88vh;display:flex;flex-direction:column;border-radius:6px'
    overlay.appendChild(card)
    document.body.appendChild(overlay)

    const close = () => { overlay.remove(); resolve() }
    let saving = false
    let applyButton = null
    let readTemplateFromPanel = () => options.defaultTemplate

    const header = document.createElement('div')
    header.style.cssText = 'padding:16px 20px;border-bottom:1px solid #eee'
    const title = document.createElement('h3')
    title.style.cssText = 'margin:0'
    title.textContent = 'Vakcommentaar'
    const subtitle = document.createElement('p')
    subtitle.style.cssText = 'margin:.3em 0 0;color:#888'
    subtitle.textContent = 'Rapport: ' + (options.reportName || '')
    header.appendChild(title)
    header.appendChild(subtitle)
    card.appendChild(header)

    const list = document.createElement('div')
    list.style.cssText = 'overflow-y:auto;padding:4px 20px;flex:1'
    card.appendChild(list)

    const footer = document.createElement('div')
    footer.style.cssText = 'padding:14px 20px;border-top:1px solid #eee;display:flex;align-items:center;gap:12px'
    const saveButton = document.createElement('button')
    saveButton.style.cssText =
      'padding:8px 14px;background:#2f9e44;color:#fff;border:none;border-radius:4px;cursor:pointer'
    const progress = document.createElement('span')
    progress.style.cssText = 'color:#888'
    const closeButton = document.createElement('button')
    closeButton.style.cssText = 'padding:8px 14px;margin-left:auto'
    closeButton.textContent = 'Sluiten'
    closeButton.addEventListener('click', close)
    footer.appendChild(saveButton)
    footer.appendChild(progress)
    footer.appendChild(closeButton)
    card.appendChild(footer)

    const selectedRows = () => rows.filter(row => row.checkbox.checked)
    const updateCount = () => { saveButton.textContent = `Opslaan (${selectedRows().length} geselecteerd)` }

    const createRow = pupil => {
      const element = document.createElement('div')
      element.style.cssText = 'padding:10px 0;border-bottom:1px solid #f0f0f0'

      const top = document.createElement('label')
      top.style.cssText = 'display:flex;align-items:center;gap:8px;cursor:pointer'
      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.checked = pupil.result !== pupil.existingText
      const name = document.createElement('span')
      name.style.cssText = 'font-weight:600'
      name.textContent = pupil.name
      const status = document.createElement('span')
      status.style.cssText = 'color:#888'
      status.textContent = `(${STATUS_LABELS[pupil.action] || pupil.action})`
      const indicator = document.createElement('span')
      indicator.style.cssText = 'margin-left:auto;color:#888'
      top.appendChild(checkbox)
      top.appendChild(name)
      top.appendChild(status)
      top.appendChild(indicator)

      const textarea = document.createElement('textarea')
      textarea.value = pupil.result
      textarea.style.cssText =
        'width:100%;box-sizing:border-box;min-height:60px;margin-top:6px;padding:8px;' +
        'border:1px solid #ccc;border-radius:4px;font:inherit;resize:vertical'

      checkbox.addEventListener('change', updateCount)
      textarea.addEventListener('input', () => {
        checkbox.checked = textarea.value !== pupil.existingText
        updateCount()
      })

      element.appendChild(top)
      element.appendChild(textarea)

      const setIndicator = (text, color) => { indicator.textContent = text; indicator.style.color = color || '#888' }

      const rowSave = document.createElement('button')
      rowSave.style.cssText = 'margin-left:8px;padding:2px 8px;border:1px solid #2f9e44;background:#fff;color:#2f9e44;border-radius:4px;cursor:pointer'
      rowSave.textContent = 'Opslaan'
      top.appendChild(rowSave)

      const applyRow = data => {
        pupil.existingText = data.existingText
        pupil.action = data.action
        textarea.value = data.result
        status.textContent = `(${STATUS_LABELS[data.action] || data.action})`
        checkbox.checked = data.result !== data.existingText
        setIndicator('', '#888')
      }

      const built = { pupil, element, checkbox, textarea, setIndicator, applyRow, rowSave }
      rowSave.addEventListener('click', async () => {
        if (saving) return
        setBusy(true)
        setIndicator('bezig…', '#888')
        try {
          await options.onSave(pupil, textarea.value)
          pupil.existingText = textarea.value
          setIndicator('✓', '#2f9e44')
          checkbox.checked = false
          updateCount()
        } catch (error) {
          setIndicator('✗ ' + error, '#e03131')
        }
        setBusy(false)
      })
      return built
    }

    const rows = pupils.map(createRow)
    rows.forEach(row => list.appendChild(row.element))
    updateCount()

    const setBusy = isBusy => {
      saving = isBusy
      saveButton.disabled = isBusy
      if (applyButton) applyButton.disabled = isBusy
      rows.forEach(row => { row.rowSave.disabled = isBusy })
    }

    const applyTemplate = () => {
      if (saving) return
      const template = readTemplateFromPanel()
      const updated = options.onApplyTemplate(template)
      const updatedByPupil = new Map(updated.map(data => [String(data.pupilID), data]))
      for (const row of rows) {
        const data = updatedByPupil.get(String(row.pupil.pupilID))
        if (!data) continue
        row.applyRow(data)
      }
      updateCount()
    }

    header.appendChild(buildTemplatePanel(options, applyTemplate))

    saveButton.addEventListener('click', async () => {
      if (saving) return
      const queue = selectedRows()
      if (queue.length === 0) return
      setBusy(true)
      let saved = 0
      let failed = 0
      const report = () =>
        { progress.textContent = `Opgeslagen ${saved}/${queue.length}` + (failed ? ` · ${failed} mislukt` : '') }
      report()
      for (const row of queue) {
        row.setIndicator('bezig…', '#888')
        try {
          await options.onSave(row.pupil, row.textarea.value)
          row.pupil.existingText = row.textarea.value
          row.setIndicator('✓', '#2f9e44')
          row.checkbox.checked = false
          saved += 1
        } catch (error) {
          row.setIndicator('✗ ' + error, '#e03131')
          failed += 1
        }
        report()
        if (row !== queue[queue.length - 1]) await humanPause()
      }
      setBusy(false)
      updateCount()
    })

    function buildTemplatePanel(panelOptions, onApply) {
      const wrapper = document.createElement('div')
      wrapper.style.cssText = 'margin-top:12px'

      const toggle = document.createElement('button')
      toggle.style.cssText = 'background:none;border:none;padding:0;color:#1971c2;cursor:pointer;font:inherit'
      toggle.textContent = '▸ Sjabloon aanpassen'
      wrapper.appendChild(toggle)

      const body = document.createElement('div')
      body.style.cssText = 'display:none;margin-top:10px;padding:10px;background:#f8f9fa;border-radius:4px'
      wrapper.appendChild(body)
      toggle.addEventListener('click', () => {
        const open = body.style.display === 'none'
        body.style.display = open ? 'block' : 'none'
        toggle.textContent = (open ? '▾' : '▸') + ' Sjabloon aanpassen'
      })

      const namesHeading = document.createElement('div')
      namesHeading.style.cssText = 'font-weight:600;margin-bottom:6px'
      namesHeading.textContent = 'Kolomnamen'
      body.appendChild(namesHeading)

      const nameInputs = []
      for (const column of panelOptions.columns) {
        const nameRow = document.createElement('div')
        nameRow.style.cssText = 'display:flex;align-items:center;gap:8px;margin:4px 0'
        const original = document.createElement('span')
        original.style.cssText = 'color:#888;min-width:90px'
        original.textContent = column.short + ' →'
        const input = document.createElement('input')
        input.type = 'text'
        input.value = column.name
        input.style.cssText = 'flex:1;padding:4px 6px;border:1px solid #ccc;border-radius:4px;font:inherit'
        const pin = document.createElement('button')
        pin.style.cssText = 'border:none;background:none;cursor:pointer;font-size:15px'
        let pinned = column.pinned
        const paintPin = () => { pin.textContent = pinned ? '📌' : '▫'; pin.title = pinned ? 'Onthouden voor deze groep' : 'Niet onthouden' }
        paintPin()
        pin.addEventListener('click', () => {
          pinned = !pinned
          pinned ? panelOptions.onPin(column.short, input.value) : panelOptions.onForget(column.short)
          paintPin()
        })
        input.addEventListener('input', () => {
          if (pinned) panelOptions.onPin(column.short, input.value)
          updatePreview()
        })
        nameRow.appendChild(original)
        nameRow.appendChild(input)
        nameRow.appendChild(pin)
        body.appendChild(nameRow)
        nameInputs.push({ refID: column.refID, input })
      }

      const formatToggle = document.createElement('button')
      formatToggle.style.cssText = 'background:none;border:none;padding:0;margin-top:8px;color:#1971c2;cursor:pointer;font:inherit'
      formatToggle.textContent = '▸ Opmaak'
      body.appendChild(formatToggle)

      const formatBody = document.createElement('div')
      formatBody.style.cssText = 'display:none;margin-top:6px'
      body.appendChild(formatBody)
      formatToggle.addEventListener('click', () => {
        const open = formatBody.style.display === 'none'
        formatBody.style.display = open ? 'block' : 'none'
        formatToggle.textContent = (open ? '▾' : '▸') + ' Opmaak'
      })

      const makeField = (labelText, value) => {
        const fieldRow = document.createElement('div')
        fieldRow.style.cssText = 'display:flex;align-items:center;gap:8px;margin:4px 0'
        const fieldLabel = document.createElement('span')
        fieldLabel.style.cssText = 'color:#888;min-width:90px'
        fieldLabel.textContent = labelText
        const input = document.createElement('input')
        input.type = 'text'
        input.value = value
        input.style.cssText = 'flex:1;padding:4px 6px;border:1px solid #ccc;border-radius:4px;font:inherit'
        input.addEventListener('input', updatePreview)
        fieldRow.appendChild(fieldLabel)
        fieldRow.appendChild(input)
        formatBody.appendChild(fieldRow)
        return input
      }
      const prefixInput = makeField('Begin:', panelOptions.defaultTemplate.prefix)
      const clauseInput = makeField('Per kolom:', panelOptions.defaultTemplate.clausePattern)
      const separatorInput = makeField('Tussen:', panelOptions.defaultTemplate.separator)
      const terminatorInput = makeField('Einde:', panelOptions.defaultTemplate.terminator)

      const preview = document.createElement('div')
      preview.style.cssText = 'margin-top:10px;color:#444'
      body.appendChild(preview)

      const actions = document.createElement('div')
      actions.style.cssText = 'margin-top:10px;display:flex;gap:8px'
      applyButton = document.createElement('button')
      applyButton.style.cssText = 'padding:6px 12px;background:#1971c2;color:#fff;border:none;border-radius:4px;cursor:pointer'
      applyButton.textContent = 'Toepassen op iedereen'
      const resetButton = document.createElement('button')
      resetButton.style.cssText = 'padding:6px 12px'
      resetButton.textContent = 'herstel standaard'
      actions.appendChild(applyButton)
      actions.appendChild(resetButton)
      body.appendChild(actions)

      readTemplateFromPanel = () => ({
        prefix: prefixInput.value,
        clausePattern: clauseInput.value,
        separator: separatorInput.value,
        terminator: terminatorInput.value,
        names: Object.fromEntries(nameInputs.map(entry => [entry.refID, entry.input.value])),
      })

      function updatePreview() {
        const rendered = renderTemplate(readTemplateFromPanel(), panelOptions.sampleSegments)
        preview.textContent = 'Voorbeeld: ' + (rendered === null ? '(geen scores)' : rendered)
      }
      updatePreview()

      applyButton.addEventListener('click', onApply)
      resetButton.addEventListener('click', () => {
        const template = panelOptions.defaultTemplate
        prefixInput.value = template.prefix
        clauseInput.value = template.clausePattern
        separatorInput.value = template.separator
        terminatorInput.value = template.terminator
        nameInputs.forEach(entry => { entry.input.value = template.names[entry.refID] })
        updatePreview()
      })

      return wrapper
    }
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

})()
