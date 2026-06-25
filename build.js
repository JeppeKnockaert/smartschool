const fs = require('fs')
const path = require('path')

const SRC_ORDER = [
  'sentence-builder.js',
  'comment-merger.js',
  'score-model.js',
  'review-list.js',
  'report-comments.js',
  'skore-bridge.js',
  'rename-store.js',
  'ui.js',
  'main.js',
]

const sourceDirectory = path.join(__dirname, 'src')
const headerPath = path.join(__dirname, 'userscript-header.txt')
const distDirectory = path.join(__dirname, 'dist')

const RELEASE_FILE = 'skore-score-sentence.user.js'
const DEV_FILE = 'skore-score-sentence.dev.user.js'

function readHeader(dev) {
  const header = fs.readFileSync(headerPath, 'utf8').trimEnd()
  if (!dev) {
    return header
  }
  // The dev build is loaded locally, never published, so it carries a distinct
  // name and drops the auto-update URLs that would otherwise fight the release.
  // A unique version per build lets Tampermonkey re-import the local file on each
  // rebuild when "Allow access to file URLs" is enabled.
  const buildTimestamp = Date.now()
  return header
    .split('\n')
    .filter(line => !/^\/\/\s*@(updateURL|downloadURL)\b/.test(line))
    .map(line => line.replace(/^(\/\/\s*@name\s+\S.*?)\s*$/, '$1 (DEV)'))
    .map(line => line.replace(/^(\/\/\s*@version\s+)(\S+)\s*$/, `$1$2-dev.${buildTimestamp}`))
    .join('\n')
}

function build(dev) {
  const header = readHeader(dev)
  const bodies = SRC_ORDER
    .map(name => path.join(sourceDirectory, name))
    .filter(fs.existsSync)
    .map(file => fs.readFileSync(file, 'utf8'))
    .map(code => code.replace(/^.*typeof module.*$/gm, '').trimEnd())
    .join('\n\n')

  fs.mkdirSync(distDirectory, { recursive: true })
  const fileName = dev ? DEV_FILE : RELEASE_FILE
  const output = `${header}\n\n(function () {\n'use strict'\n\n${bodies}\n\n})()\n`
  fs.writeFileSync(path.join(distDirectory, fileName), output)
  console.log(`Built dist/${fileName}`)
}

const dev = process.argv.includes('--dev')
const watch = process.argv.includes('--watch')

build(dev)

if (watch) {
  let rebuildTimer = null
  const rebuild = () => {
    clearTimeout(rebuildTimer)
    rebuildTimer = setTimeout(() => {
      try {
        build(dev)
        return
      } catch (error) {
        console.error(error.message)
      }
    }, 50)
  }

  fs.watch(sourceDirectory, rebuild)
  fs.watch(headerPath, rebuild)
  console.log('Watching src/ and userscript-header.txt for changes...')
}
