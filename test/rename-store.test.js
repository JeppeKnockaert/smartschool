const test = require('node:test')
const assert = require('node:assert/strict')
const { renameKey, resolveDefaultNames } = require('../src/rename-store.js')

test('renameKey joins class, course, and short', () => {
  assert.equal(renameKey('900', '50', 'EO+EE'), '900:50:EO+EE')
})

test('resolveDefaultNames uses a saved rename and marks it pinned', () => {
  const columns = [
    { refID: '1286371', colID: 'E', label: 'EO+EE', max: 20 },
    { refID: '1286365', colID: 'F', label: 'Spreken', max: 10 },
  ]
  const saved = { '900:50:EO+EE': 'EE' }
  assert.deepEqual(resolveDefaultNames(columns, saved, '900', '50'), [
    { refID: '1286371', short: 'EO+EE', name: 'EE', pinned: true, max: 20 },
    { refID: '1286365', short: 'Spreken', name: 'Spreken', pinned: false, max: 10 },
  ])
})

test('resolveDefaultNames ignores a rename saved for another group', () => {
  const columns = [{ refID: '1286371', colID: 'E', label: 'EO+EE', max: 20 }]
  const saved = { '901:50:EO+EE': 'EE' }
  assert.deepEqual(resolveDefaultNames(columns, saved, '900', '50'), [
    { refID: '1286371', short: 'EO+EE', name: 'EO+EE', pinned: false, max: 20 },
  ])
})
