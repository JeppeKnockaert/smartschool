const test = require('node:test')
const assert = require('node:assert/strict')
const { formatScore } = require('../src/sentence-builder.js')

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
