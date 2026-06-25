const RENAMES_STORAGE_KEY = 'skore-score-sentence:renames'

function renameKey(classID, courseID, short) {
  return `${classID}:${courseID}:${short}`
}

function resolveDefaultNames(columns, savedRenames, classID, courseID) {
  return columns.map(column => {
    const saved = savedRenames[renameKey(classID, courseID, column.label)]
    const pinned = saved !== undefined
    return {
      refID: column.refID,
      short: column.label,
      name: pinned ? saved : column.label,
      pinned,
      max: column.max,
    }
  })
}

function readRenames() {
  try {
    return JSON.parse(window.localStorage.getItem(RENAMES_STORAGE_KEY)) || {}
  } catch (error) {
    return {}
  }
}

function writeRenames(renames) {
  try {
    window.localStorage.setItem(RENAMES_STORAGE_KEY, JSON.stringify(renames))
  } catch (error) {
    return
  }
}

function saveRename(classID, courseID, short, renamed) {
  const renames = readRenames()
  renames[renameKey(classID, courseID, short)] = renamed
  writeRenames(renames)
}

function forgetRename(classID, courseID, short) {
  const renames = readRenames()
  delete renames[renameKey(classID, courseID, short)]
  writeRenames(renames)
}

if (typeof module !== 'undefined' && module.exports) module.exports = { renameKey, resolveDefaultNames, readRenames, saveRename, forgetRename, RENAMES_STORAGE_KEY }
