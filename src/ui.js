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
