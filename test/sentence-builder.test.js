const test = require('node:test')
const assert = require('node:assert/strict')
const { formatScore, buildSentence } = require('../src/sentence-builder.js')

test('formatScore keeps one decimal as comma', () => {
  assert.equal(formatScore('17.5'), '17,5')
})

test('formatScore drops trailing zero decimals to integer', () => {
  assert.equal(formatScore('7'), '7')
  assert.equal(formatScore('15.0'), '15')
})

test('formatScore handles a real numeric input', () => {
  assert.equal(formatScore(8.8), '8,8')
})

test('formatScore returns null for empty or non-numeric', () => {
  assert.equal(formatScore(''), null)
  assert.equal(formatScore('   '), null)
  assert.equal(formatScore('abc'), null)
  assert.equal(formatScore(null), null)
  assert.equal(formatScore(undefined), null)
})

test('buildSentence formats included skills with comma decimals', () => {
  const segments = [
    { label: 'CONN', score: '15', max: 20 },
    { label: 'CO+CE', score: '17.5', max: 20 },
  ]
  assert.equal(buildSentence('EX2', segments), 'EX2: CONN 15/20; CO+CE 17,5/20.')
})

test('buildSentence skips segments without a score', () => {
  const segments = [
    { label: 'CONN', score: '', max: 20 },
    { label: 'LITT', score: '12', max: 20 },
  ]
  assert.equal(buildSentence('DW3', segments), 'DW3: LITT 12/20.')
})

test('buildSentence returns null when no segment has a score', () => {
  const segments = [{ label: 'CONN', score: '', max: 20 }]
  assert.equal(buildSentence('DW3', segments), null)
})
