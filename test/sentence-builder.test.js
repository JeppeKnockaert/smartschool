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

const { renderTemplate, DEFAULT_CLAUSE_PATTERN, DEFAULT_SEPARATOR, DEFAULT_TERMINATOR } = require('../src/sentence-builder.js')

function baseConfig(overrides) {
  return Object.assign({
    prefix: 'EX2: ',
    clausePattern: DEFAULT_CLAUSE_PATTERN,
    separator: DEFAULT_SEPARATOR,
    terminator: DEFAULT_TERMINATOR,
    names: {},
  }, overrides)
}

test('renderTemplate fills the default pattern for every scored column', () => {
  const segments = [
    { refID: '1', label: 'VOC', score: '15', max: 20 },
    { refID: '2', label: 'CO+CE', score: '17.5', max: 20 },
  ]
  assert.equal(renderTemplate(baseConfig(), segments), 'EX2: VOC 15/20; CO+CE 17,5/20.')
})

test('renderTemplate drops a missing middle column and leaves one separator', () => {
  const segments = [
    { refID: '1', label: 'EE', score: '16', max: 20 },
    { refID: '2', label: 'Spreken', score: '', max: 10 },
    { refID: '3', label: 'Luisteren', score: '7', max: 10 },
  ]
  assert.equal(renderTemplate(baseConfig(), segments), 'EX2: EE 16/20; Luisteren 7/10.')
})

test('renderTemplate applies a renamed label keyed by refID', () => {
  const segments = [{ refID: '1', label: 'EO+EE', score: '16', max: 20 }]
  assert.equal(renderTemplate(baseConfig({ names: { '1': 'EE' } }), segments), 'EX2: EE 16/20.')
})

test('renderTemplate honours a custom clause pattern', () => {
  const segments = [{ refID: '1', label: 'VOC', score: '15', max: 20 }]
  const config = baseConfig({ clausePattern: '⟨naam⟩: ⟨score⟩ op ⟨max⟩' })
  assert.equal(renderTemplate(config, segments), 'EX2: VOC: 15 op 20.')
})

test('renderTemplate honours a custom separator and terminator', () => {
  const segments = [
    { refID: '1', label: 'VOC', score: '15', max: 20 },
    { refID: '2', label: 'CE', score: '12', max: 20 },
  ]
  const config = baseConfig({ separator: ' / ', terminator: '!' })
  assert.equal(renderTemplate(config, segments), 'EX2: VOC 15/20 / CE 12/20!')
})

test('renderTemplate returns null when no segment has a numeric score', () => {
  const segments = [{ refID: '1', label: 'VOC', score: '', max: 20 }]
  assert.equal(renderTemplate(baseConfig(), segments), null)
})
