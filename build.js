const fs = require('fs')
const path = require('path')

const SRC_ORDER = [
  'sentence-builder.js',
  'comment-merger.js',
  'score-model.js',
  'report-comments.js',
  'skore-bridge.js',
  'ui.js',
  'main.js',
]

const header = fs.readFileSync(path.join(__dirname, 'userscript-header.txt'), 'utf8').trimEnd()

const bodies = SRC_ORDER
  .map(name => path.join(__dirname, 'src', name))
  .filter(fs.existsSync)
  .map(file => fs.readFileSync(file, 'utf8'))
  .map(code => code.replace(/^.*typeof module.*$/gm, '').trimEnd())
  .join('\n\n')

fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true })
const output = `${header}\n\n(function () {\n'use strict'\n\n${bodies}\n\n})()\n`
fs.writeFileSync(path.join(__dirname, 'dist', 'skore-score-sentence.user.js'), output)
console.log('Built dist/skore-score-sentence.user.js')
