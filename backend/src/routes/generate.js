const express = require("express")
const {
  aiSuggestions,
  generateRandomPassword,
  entropyBits,
  toHumanDuration,
  crackTimeEstimateSeconds,
  round2
} = require("../utils/analysis")

const router = express.Router()

/**
 * GET /api/generate
 * Returns strategy-labeled password suggestions using the smart aiSuggestions engine.
 * Optional query param: ?seed=someword  (uses that as the mutation seed)
 * Falls back to a neutral seed word so all 4 strategies are represented.
 */
router.get("/generate", (req, res) => {
  const count = parseInt(req.query.count || "6", 10)
  const seed  = typeof req.query.seed === "string" && req.query.seed.trim()
    ? req.query.seed.trim()
    : ""

  const suggestions = aiSuggestions(seed, clamp(count, 3, 12))

  const passwords = suggestions.map((s) => {
    const bits    = entropyBits(s.password)
    const seconds = crackTimeEstimateSeconds(s.password, 1e10)
    return {
      password:      s.password,
      strategy:      s.strategy,
      entropyBits:   round2(bits),
      crackTimeHuman: toHumanDuration(seconds)
    }
  })

  res.json({ passwords })
})

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n))
}

module.exports = router
