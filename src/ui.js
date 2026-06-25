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
      return { pupil, element, checkbox, textarea, setIndicator }
    }

    const rows = pupils.map(createRow)
    rows.forEach(row => list.appendChild(row.element))
    updateCount()

    let saving = false
    saveButton.addEventListener('click', async () => {
      if (saving) return
      const queue = selectedRows()
      if (queue.length === 0) return
      saving = true
      saveButton.disabled = true
      let saved = 0
      let failed = 0
      const report = () =>
        { progress.textContent = `Opgeslagen ${saved}/${queue.length}` + (failed ? ` · ${failed} mislukt` : '') }
      report()
      for (const row of queue) {
        row.setIndicator('bezig…', '#888')
        try {
          await options.onSave(row.pupil, row.textarea.value)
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
      saving = false
      saveButton.disabled = false
      updateCount()
    })
  })
}
