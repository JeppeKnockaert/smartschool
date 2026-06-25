const test = require('node:test')
const assert = require('node:assert/strict')
const { buildReviewList } = require('../src/review-list.js')

function templateFor(prefix) {
  return {
    prefix: prefix + ': ',
    clausePattern: '⟨naam⟩ ⟨score⟩/⟨max⟩',
    separator: '; ',
    terminator: '.',
    names: {},
  }
}

test('builds one row per on-report pupil in grid order, mixing scored and no-score', () => {
  const pupils = [
    { pupilID: '1', name: 'Aerts, Finn' },
    { pupilID: '2', name: 'Bauwens, Lotte' },
    { pupilID: '3', name: 'Claes, Mila' },
  ]
  const scoreModel = [
    { pupilID: '1', name: 'Aerts, Finn', segments: [{ label: 'VOC', score: '15', max: 20 }] },
    { pupilID: '3', name: 'Claes, Mila', segments: [{ label: 'VOC', score: '12', max: 20 }] },
  ]
  const existingComments = new Map([
    ['1', ''],
    ['2', 'Mooi werk.'],
    ['3', ''],
  ])
  const list = buildReviewList({ pupils, scoreModel, existingComments, template: templateFor('EX2'), mergePrefix: 'EX2' })
  assert.deepEqual(list, [
    { pupilID: '1', name: 'Aerts, Finn', existingText: '', result: 'EX2: VOC 15/20.', action: 'appended' },
    { pupilID: '2', name: 'Bauwens, Lotte', existingText: 'Mooi werk.', result: 'Mooi werk.', action: 'noscore' },
    { pupilID: '3', name: 'Claes, Mila', existingText: '', result: 'EX2: VOC 12/20.', action: 'appended' },
  ])
})

test('excludes pupils that are not on the report', () => {
  const pupils = [
    { pupilID: '1', name: 'Aerts, Finn' },
    { pupilID: '2', name: 'Bauwens, Lotte' },
  ]
  const scoreModel = [
    { pupilID: '1', name: 'Aerts, Finn', segments: [{ label: 'VOC', score: '15', max: 20 }] },
  ]
  const existingComments = new Map([['1', '']])
  const list = buildReviewList({ pupils, scoreModel, existingComments, template: templateFor('EX2'), mergePrefix: 'EX2' })
  assert.deepEqual(list.map(row => row.pupilID), ['1'])
})

test('treats a pupil whose scores are all non-numeric as an editable no-score row', () => {
  const pupils = [{ pupilID: '1', name: 'Aerts, Finn' }]
  const scoreModel = [
    { pupilID: '1', name: 'Aerts, Finn', segments: [{ label: 'VOC', score: '', max: 20 }] },
  ]
  const existingComments = new Map([['1', 'Bestaande tekst.']])
  const list = buildReviewList({ pupils, scoreModel, existingComments, template: templateFor('EX2'), mergePrefix: 'EX2' })
  assert.deepEqual(list, [
    { pupilID: '1', name: 'Aerts, Finn', existingText: 'Bestaande tekst.', result: 'Bestaande tekst.', action: 'noscore' },
  ])
})

test('replaces an existing same-prefix segment for a scored pupil', () => {
  const pupils = [{ pupilID: '1', name: 'Aerts, Finn' }]
  const scoreModel = [
    { pupilID: '1', name: 'Aerts, Finn', segments: [{ label: 'VOC', score: '18', max: 20 }] },
  ]
  const existingComments = new Map([['1', 'EX2: VOC 10/20.']])
  const list = buildReviewList({ pupils, scoreModel, existingComments, template: templateFor('EX2'), mergePrefix: 'EX2' })
  assert.deepEqual(list, [
    { pupilID: '1', name: 'Aerts, Finn', existingText: 'EX2: VOC 10/20.', result: 'EX2: VOC 18/20.', action: 'replaced' },
  ])
})
