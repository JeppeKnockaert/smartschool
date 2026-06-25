const test = require('node:test')
const assert = require('node:assert/strict')
const evaluations = require('../fixtures/evaluations.json')
const { includedColumns, buildScoreModel } = require('../src/score-model.js')

test('includedColumns keeps cumulate columns keyed by refID with short labels', () => {
  const columns = includedColumns(evaluations)
  assert.deepEqual(columns, [
    { refID: '1286371', colID: 'E', label: 'GRAMM', max: 20 },
    { refID: '1286365', colID: 'F', label: 'VOC', max: 20 },
    { refID: '1286341', colID: 'G', label: 'CE', max: 20 },
    { refID: '1286353', colID: 'H', label: 'EO', max: 40 },
  ])
})

test('buildScoreModel matches cells to columns by refID, not evaluationID', () => {
  const columns = includedColumns(evaluations)
  const cells = [
    { refID: '1286371', pupilID: '30001', raw: '7.5' },
    { refID: '1286341', pupilID: '30001', raw: '19' },
    { refID: '1286365', pupilID: '30002', raw: '8.1' },
  ]
  const pupils = [
    { pupilID: '30001', name: 'Janssens, Lucas' },
    { pupilID: '30002', name: 'Peeters, Noah' },
    { pupilID: '30003', name: 'Maes, Emma' },
  ]
  const model = buildScoreModel(cells, columns, pupils)
  assert.deepEqual(model, [
    { pupilID: '30001', name: 'Janssens, Lucas', segments: [
      { refID: '1286371', label: 'GRAMM', score: '7.5', max: 20 },
      { refID: '1286341', label: 'CE', score: '19', max: 20 },
    ]},
    { pupilID: '30002', name: 'Peeters, Noah', segments: [
      { refID: '1286365', label: 'VOC', score: '8.1', max: 20 },
    ]},
  ])
})
