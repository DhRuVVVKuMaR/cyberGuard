const express = require("express")
const {
  entropyBits,
  crackTimeEstimateSeconds,
  dictionaryAttackSeconds,
  toHumanDuration,
  patternFindings,
  strengthLabel,
  getComposition,
  round2
} = require("../utils/analysis")
const { getBreachSet } = require("../utils/breachCache")
const { getAIAnalysis } = require("../utils/groqAI")

const router = express.Router()

router.post("/ai-analyze", async (req, res, next) => {
  try {
    const body = req.body || {}
    const password = typeof body.password === "string" ? body.password : ""

    if (password.length > 256) {
      return res.status(400).json({ error: "Password too long" })
    }
    if (!password.trim()) {
      return res.status(400).json({ error: "Password is required" })
    }

    const trimmed = password.trim()

    // Compute all metadata locally — the password itself is never forwarded
    const breachSet   = getBreachSet()
    const breached    = breachSet ? breachSet.has(trimmed) : false
    const patterns    = patternFindings(trimmed)
    const bits        = entropyBits(trimmed)
    const composition = getComposition(trimmed)
    const strength    = strengthLabel(bits, { breached, patternCount: patterns.length })

    const bruteSeconds = crackTimeEstimateSeconds(trimmed, 1e10)
    const dictSeconds  = dictionaryAttackSeconds(trimmed, patterns, bits)

    const metadata = {
      length:           trimmed.length,
      entropyBits:      round2(bits),
      strength,
      patterns,
      composition,
      breached,
      crackTimeHuman:     toHumanDuration(bruteSeconds),
      dictCrackTimeHuman: toHumanDuration(dictSeconds)
    }

    const analysis = await getAIAnalysis(metadata)

    return res.status(200).json({
      ...analysis,
      privacyNote: "Your password was never sent to the AI — only computed metadata was analysed."
    })
  } catch (err) {
    if (err.message === "GROQ_API_KEY not configured") {
      return res.status(503).json({ error: "AI service not configured. Add GROQ_API_KEY to .env" })
    }
    next(err)
  }
})

module.exports = router
