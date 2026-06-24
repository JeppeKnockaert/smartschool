const test = require('node:test')
const assert = require('node:assert/strict')
const { mergeComment } = require('../src/comment-merger.js')

test('appends to an empty comment as a standalone sentence', () => {
  const result = mergeComment('', 'EX2: CONN 15/20.', 'EX2')
  assert.deepEqual(result, { text: 'EX2: CONN 15/20.', action: 'appended' })
})

test('appends after existing prose with a single space', () => {
  const result = mergeComment('Goed gewerkt dit jaar.', 'EX2: CONN 15/20.', 'EX2')
  assert.deepEqual(result, {
    text: 'Goed gewerkt dit jaar. EX2: CONN 15/20.',
    action: 'appended',
  })
})

test('replaces an existing same-prefix segment in place', () => {
  const existing = 'Goed gewerkt. EX2: CONN 10/20; LITT 9/20. Fijne vakantie.'
  const result = mergeComment(existing, 'EX2: CONN 15/20; LITT 12/20.', 'EX2')
  assert.deepEqual(result, {
    text: 'Goed gewerkt. EX2: CONN 15/20; LITT 12/20. Fijne vakantie.',
    action: 'replaced',
  })
})

test('reports unchanged when the same sentence already ends the comment', () => {
  const existing = 'Goed gewerkt. EX2: CONN 15/20.'
  const result = mergeComment(existing, 'EX2: CONN 15/20.', 'EX2')
  assert.deepEqual(result, { text: existing, action: 'unchanged' })
})

test('does not match the prefix as a suffix of another word', () => {
  const existing = 'Zie document BEX2: nota.'
  const result = mergeComment(existing, 'EX2: CONN 15/20.', 'EX2')
  assert.deepEqual(result, {
    text: 'Zie document BEX2: nota. EX2: CONN 15/20.',
    action: 'appended',
  })
})
