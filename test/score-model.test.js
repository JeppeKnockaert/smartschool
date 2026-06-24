const test = require('node:test')
const assert = require('node:assert/strict')
const evaluations = require('../fixtures/evaluations.json')
const { includedColumns, buildScoreModel } = require('../src/score-model.js')

test('includedColumns keeps only cumulate columns with short labels', () => {
  const columns = includedColumns(evaluations)
  assert.deepEqual(columns, [
    { evaluationID: '1259853', colID: 'E', label: 'CONN', max: 20 },
    { evaluationID: '1259851', colID: 'F', label: 'LITT', max: 20 },
    { evaluationID: '1254299', colID: 'G', label: 'CO+CE', max: 20 },
    { evaluationID: '1254295', colID: 'H', label: 'EO+EE', max: 20 },
  ])
})

test('buildScoreModel maps cells to ordered segments per pupil', () => {
  const columns = includedColumns(evaluations)
  const cells = [
    { evaluationID: '1259853', pupilID: '30001', raw: '12.2' },
    { evaluationID: '1254299', pupilID: '30001', raw: '17.5' },
    { evaluationID: '1254299', pupilID: '30002', raw: '8.8' },
  ]
  const pupils = [
    { pupilID: '30001', name: 'Janssens, Lucas' },
    { pupilID: '30002', name: 'Peeters, Noah' },
    { pupilID: '30003', name: 'Maes, Emma' },
  ]
  const model = buildScoreModel(cells, columns, pupils)
  assert.deepEqual(model, [
    {
      pupilID: '30001',
      name: 'Janssens, Lucas',
      segments: [
        { label: 'CONN', score: '12.2', max: 20 },
        { label: 'CO+CE', score: '17.5', max: 20 },
      ],
    },
    {
      pupilID: '30002',
      name: 'Peeters, Noah',
      segments: [{ label: 'CO+CE', score: '8.8', max: 20 }],
    },
  ])
})
