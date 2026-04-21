const express = require("express")
const {
  entropyBits,
  crackTimeEstimateSeconds,
  dictionaryAttackSeconds,
  toHumanDuration,
  patternFindings,
  strengthLabel,
  aiSuggestions,
  getComposition,
  getCriteria,
  calcScore,
  round2
} = require("../utils/analysis")
const { getBreachSet } = require("../utils/breachCache")

const router = express.Router()

router.post("/analyze", async (req, res, next) => {
  try {
    const body = req.body || {}
    const password = typeof body.password === "string" ? body.password : ""

    if (password.length > 256) {
      return res.status(400).json({ error: "Password too long" })
    }

    const trimmed = password.trim()

    const breachSet = getBreachSet()
    const breached = breachSet ? breachSet.has(trimmed) : false

    const patterns = patternFindings(trimmed)
    const bits = entropyBits(trimmed)

    // Brute-force crack time (assumes attacker tries every possible combination)
    const bruteSeconds = crackTimeEstimateSeconds(trimmed, 1e10)
    const bruteTimeHuman = toHumanDuration(bruteSeconds)

    // Dictionary attack crack time (attacker uses wordlist + common mutations)
    // Much faster against passwords with predictable patterns
    const dictSeconds = dictionaryAttackSeconds(trimmed, patterns, bits)
    const dictTimeHuman = toHumanDuration(dictSeconds)

    const strength = strengthLabel(bits, { breached, patternCount: patterns.length })
    const composition = getComposition(trimmed)
    const criteria = getCriteria(trimmed, breached, patterns)
    const score = calcScore(bits, breached, patterns, trimmed)

    const warnings = []
    if (breached) warnings.push("Password found in breach dictionary")
    if (patterns.includes("sequential_pattern")) warnings.push("Predictable sequence detected (e.g. qwerty, 1234)")
    if (patterns.includes("repeated_character")) warnings.push("Repeated character pattern detected")
    if (patterns.includes("year_pattern")) warnings.push("Year-like pattern detected")
    if (patterns.includes("all_digits")) warnings.push("Digits-only passwords are easy to guess")
    if (patterns.includes("simple_wordlike")) warnings.push("Simple word-like structure detected")

    // Suggestions now return { password, strategy } objects
    const suggestions = trimmed ? aiSuggestions(trimmed, 6) : aiSuggestions("CyberGuard", 6)

    return res.status(200).json({
      input: { length: trimmed.length },
      strength,
      score,
      entropyBits: round2(bits),
      poolSize: Math.round(Math.pow(2, bits / (trimmed.length || 1))),
      // Brute-force attack metrics
      crackTimeSeconds: Math.round(bruteSeconds),
      crackTimeHuman: bruteTimeHuman,
      // Dictionary attack metrics (NEW)
      dictCrackTimeSeconds: Math.round(dictSeconds),
      dictCrackTimeHuman: dictTimeHuman,
      breached,
      patterns,
      warnings,
      composition,
      criteria,
      suggestions
    })
  } catch (err) {
    next(err)
  }
})

module.exports = router
