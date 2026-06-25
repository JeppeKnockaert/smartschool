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
