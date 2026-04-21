const BreachedPassword = require("../models/BreachedPassword")

let cache = null
let lastLoadedAt = 0

async function loadBreachSet() {
  const docs = await BreachedPassword.find({}, { value: 1 }).lean()
  const set = new Set()
  for (const d of docs) {
    if (d && typeof d.value === "string") set.add(d.value)
  }
  cache = set
  lastLoadedAt = Date.now()
  return { size: set.size, lastLoadedAt }
}

function getBreachSet() {
  return cache
}

function getCacheInfo() {
  return { loaded: !!cache, size: cache ? cache.size : 0, lastLoadedAt }
}

module.exports = { loadBreachSet, getBreachSet, getCacheInfo }

