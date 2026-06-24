const test = require('node:test')
const assert = require('node:assert/strict')
const report = require('../fixtures/report-results.json')
const { selectInfoCells } = require('../src/report-comments.js')

test('selectInfoCells returns only pupil info cells with parsed ids', () => {
  const cells = selectInfoCells(report.stream, '9287')
  assert.deepEqual(cells, [
    {
      pupilID: '30001',
      classID: '10843',
      html: '<div class="gbinfo readonly extern-editor">Lucas, prima werk dit jaar.</div>',
    },
    {
      pupilID: '30002',
      classID: '10843',
      html: '<div class="gbinfo readonly extern-editor"></div>',
    },
  ])
})
