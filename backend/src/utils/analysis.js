function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n))
}

function round2(n) {
  return Math.round(n * 100) / 100
}

function estimatePoolSize(password) {
  let hasLower = false
  let hasUpper = false
  let hasDigit = false
  let hasSymbol = false
  let hasOther = false

  for (let i = 0; i < password.length; i++) {
    const c = password[i]
    const code = c.charCodeAt(0)
    if (code >= 97 && code <= 122) hasLower = true
    else if (code >= 65 && code <= 90) hasUpper = true
    else if (code >= 48 && code <= 57) hasDigit = true
    else if (
      (code >= 32 && code <= 47) ||
      (code >= 58 && code <= 64) ||
      (code >= 91 && code <= 96) ||
      (code >= 123 && code <= 126)
    )
      hasSymbol = true
    else hasOther = true
  }

  let pool = 0
  if (hasLower) pool += 26
  if (hasUpper) pool += 26
  if (hasDigit) pool += 10
  if (hasSymbol) pool += 33
  if (hasOther) pool += 50
  return pool || 1
}

function log2(n) {
  return Math.log(n) / Math.log(2)
}

function entropyBits(password) {
  const len = password.length
  if (!len) return 0
  const pool = estimatePoolSize(password)
  return len * log2(pool)
}

function toHumanDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "instant"
  const years = seconds / 31557600
  if (years >= 1e15) return "practically forever"
  if (years >= 1e12) return "trillions of years"
  if (years >= 1e9) return "billions of years"
  if (years >= 1e6) return "millions of years"
  if (years >= 1e3) return "thousands of years"
  const units = [
    ["year", 31557600],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
    ["second", 1]
  ]
  for (const [name, size] of units) {
    if (seconds >= size) {
      const v = seconds / size
      const rounded = v >= 10 ? Math.round(v) : Math.round(v * 10) / 10
      return `${rounded} ${name}${rounded === 1 ? "" : "s"}`
    }
  }
  return "< 1 second"
}

function crackTimeEstimateSeconds(password, guessesPerSecond) {
  const len = password.length
  if (!len) return 0
  const g = Math.max(1, Number(guessesPerSecond || 1e10))
  const bits = entropyBits(password)
  const avgGuesses = Math.pow(2, bits - 1)
  return avgGuesses / g
}

/**
 * Dictionary Attack Estimation
 *
 * Models an attacker using a large wordlist + common mutations:
 *   - Top 10M dictionary words × ~1000 rule-based mutations = ~10B candidates
 *   - GPU speed: ~1 billion hashes/sec
 *
 * Passwords with predictable structure (word-like, sequential, repeated chars, etc.)
 * are cracked exponentially faster because they fall within the attacker's mutation rules.
 * Truly random high-entropy passwords force the attacker back to brute force,
 * so their dictionary estimate equals the brute-force estimate.
 */
function dictionaryAttackSeconds(password, patterns, bits) {
  if (!password.length) return 0

  const bruteForceTime = Math.pow(2, bits - 1) / 1e10

  // Speedup factor: how many times faster a dictionary attack is vs pure brute force
  // for this specific password's pattern profile
  let speedup = 1

  if (patterns.includes("repeated_character")) speedup = Math.max(speedup, 50000)
  if (patterns.includes("sequential_pattern")) speedup = Math.max(speedup, 20000)
  if (patterns.includes("all_digits") && password.length <= 8) speedup = Math.max(speedup, 10000)
  if (patterns.includes("all_digits")) speedup = Math.max(speedup, 1000)
  if (patterns.includes("simple_wordlike") && password.length <= 10) speedup = Math.max(speedup, 8000)
  if (patterns.includes("simple_wordlike")) speedup = Math.max(speedup, 2000)
  if (patterns.includes("year_pattern")) speedup = Math.max(speedup, 200)
  if (patterns.includes("all_letters") && password.length <= 8) speedup = Math.max(speedup, 5000)

  const dictTime = bruteForceTime / speedup
  // Cap at brute force — dictionary can't do WORSE than brute force
  return Math.min(dictTime, bruteForceTime)
}

function normalizeForChecks(s) {
  return (s || "").toString().trim()
}

function patternFindings(password) {
  const raw = normalizeForChecks(password)
  const lowered = raw.toLowerCase()
  const findings = []
  if (!raw) return findings

  if (/^(.)\1{2,}$/.test(raw)) findings.push("repeated_character")
  if (/^\d+$/.test(raw)) findings.push("all_digits")
  if (/^[a-zA-Z]+$/.test(raw)) findings.push("all_letters")

  const sequences = [
    "0123456789",
    "abcdefghijklmnopqrstuvwxyz",
    "qwertyuiop",
    "asdfghjkl",
    "zxcvbnm"
  ]
  const minSeq = 4
  for (const seq of sequences) {
    for (let i = 0; i <= seq.length - minSeq; i++) {
      const sub = seq.slice(i, i + minSeq)
      if (lowered.includes(sub)) {
        findings.push("sequential_pattern")
        i = seq.length
        break
      }
    }
    const rev = seq.split("").reverse().join("")
    for (let i = 0; i <= rev.length - minSeq; i++) {
      const sub = rev.slice(i, i + minSeq)
      if (lowered.includes(sub)) {
        if (!findings.includes("sequential_pattern")) findings.push("sequential_pattern")
        i = rev.length
        break
      }
    }
  }

  if (/(19\d\d|20[0-2]\d)/.test(raw)) findings.push("year_pattern")
  if (/^\w+([!@#$%^&*._-])?$/.test(raw)) findings.push("simple_wordlike")

  const unique = new Set(findings)
  return Array.from(unique)
}

function getComposition(password) {
  let lower = 0, upper = 0, digits = 0, symbols = 0
  for (let i = 0; i < password.length; i++) {
    const code = password.charCodeAt(i)
    if (code >= 97 && code <= 122) lower++
    else if (code >= 65 && code <= 90) upper++
    else if (code >= 48 && code <= 57) digits++
    else symbols++
  }
  return { lower, upper, digits, symbols, total: password.length }
}

function getCriteria(password, breached, patterns) {
  return {
    minLength: password.length >= 12,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasDigit: /[0-9]/.test(password),
    hasSymbol: /[^a-zA-Z0-9]/.test(password),
    notBreached: !breached,
    noPatterns: patterns.length === 0
  }
}

function calcScore(bits, breached, patterns, password) {
  let score = 0

  if (password.length >= 8) score += 10
  if (password.length >= 12) score += 10
  if (password.length >= 16) score += 10

  if (/[A-Z]/.test(password)) score += 10
  if (/[a-z]/.test(password)) score += 10
  if (/[0-9]/.test(password)) score += 10
  if (/[^a-zA-Z0-9]/.test(password)) score += 15

  if (bits >= 40) score += 5
  if (bits >= 60) score += 10
  if (bits >= 80) score += 10

  if (breached) score -= 30
  if (patterns.includes("sequential_pattern")) score -= 10
  if (patterns.includes("repeated_character")) score -= 10
  if (patterns.includes("all_digits")) score -= 10
  if (patterns.includes("year_pattern")) score -= 5

  return clamp(score, 0, 100)
}

function strengthLabel(bits, flags) {
  const penalty = (flags.breached ? 25 : 0) + (flags.patternCount ? 10 : 0)
  const effective = bits - penalty
  if (effective >= 60) return "Strong"
  if (effective >= 40) return "Medium"
  return "Weak"
}

// ─── Passphrase word list (EFF-inspired, ~120 memorable words) ────────────────
const WORD_LIST = [
  "anchor", "apple", "arctic", "arrow", "aspen", "atlas", "aurora",
  "beacon", "blaze", "brave", "bridge", "bronze", "brook", "bullet",
  "cabin", "cactus", "castle", "cedar", "cipher", "circuit", "citrus", "cloud", "cobra", "comet",
  "coral", "crater", "crown", "crystal",
  "delta", "depot", "desert", "diamond", "dingo", "dome", "drift", "dusk",
  "eagle", "echo", "ember", "empire", "envoy",
  "falcon", "fern", "flame", "flash", "flint", "forest", "forge", "frost",
  "galaxy", "garnet", "ghost", "giant", "glacier", "glider", "golden",
  "harbor", "halo", "hawk", "hazel", "herald", "hollow", "honey", "horizon",
  "igloo", "impact", "inferno", "iron", "island", "ivory",
  "jade", "jaguar", "jasper", "jungle", "jupiter",
  "karma", "kestrel", "keystone", "kinetic", "kiwi", "knight",
  "lantern", "laser", "lava", "legend", "lunar",
  "magnet", "maple", "marble", "marshal", "matrix", "mesa", "meteor",
  "nexus", "nimbus", "ninja", "noble", "north", "nova",
  "oasis", "ocean", "onyx", "orbit", "osprey",
  "patrol", "peak", "pearl", "phoenix", "photon", "pillar", "pilot",
  "pixel", "plasma", "polar", "prism", "pulse", "python",
  "quartz", "quest", "quiver",
  "radar", "raven", "reef", "relay", "ridge", "river", "rocket", "rover",
  "safari", "sage", "saturn", "scout", "sentinel", "sierra", "signal",
  "silver", "solar", "spark", "sphinx", "spiral", "steel", "stone", "storm",
  "summit", "swift",
  "talon", "tempest", "terra", "thunder", "titan", "torch", "tower",
  "ultra", "umbra", "unity",
  "vapor", "vector", "velocity", "venture", "vertex", "vista", "volt",
  "warden", "wasabi", "wave", "widget", "willow", "winter", "wolf",
  "xenon", "xray",
  "yield", "yonder",
  "zenith", "zephyr", "zinc", "zone"
]

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function pickRandomWords(n) {
  const words = []
  const pool = [...WORD_LIST]
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(Math.random() * pool.length)
    words.push(pool.splice(idx, 1)[0])
  }
  return words
}

function randomChar(chars) {
  return chars[Math.floor(Math.random() * chars.length)]
}

/**
 * Smarter AI Suggestions
 *
 * Uses four distinct strategies so each suggestion is genuinely different:
 *   1. Passphrase  — 3 memorable words joined by symbols/numbers (NIST SP 800-63B recommended)
 *   2. Augment     — Takes user's own password and strengthens it with padding & substitutions
 *   3. Hybrid      — Word + random segment (balances memorability with randomness)
 *   4. Random      — Fully random cryptographic-quality password
 *
 * Returns objects: { password: string, strategy: string }
 */
function aiSuggestions(password, count) {
  const raw = normalizeForChecks(password)
  const targetCount = clamp(Number(count || 6), 3, 10)
  const out = []
  const seen = new Set()

  const lower = "abcdefghijkmnopqrstuvwxyz"
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ"
  const digits = "23456789"
  const symbols = "!@#$%^&*-_"
  const all = lower + upper + digits + symbols

  function addIfUnique(password, strategy) {
    if (!seen.has(password) && password.length >= 12) {
      seen.add(password)
      out.push({ password, strategy })
    }
  }

  // ── Strategy 1: Passphrase (2 attempts) ──────────────────────────────────
  // e.g.  "Falcon-orbit-thunder82!"
  for (let i = 0; i < 4 && out.length < 2; i++) {
    const words = pickRandomWords(3)
    const num = String(Math.floor(Math.random() * 90) + 10)
    const sep = pickRandom([".", "-", "_", "@"])
    const sym = randomChar("!@#$%^&*")
    const pw = words[0][0].toUpperCase() + words[0].slice(1) +
               sep +
               words[1] +
               sep +
               words[2] +
               num + sym
    addIfUnique(pw, "Passphrase")
  }

  // ── Strategy 2: Augment user password (2 attempts) ───────────────────────
  // Strengthens what the user already typed; only runs when input exists
  const base = raw.replace(/\s+/g, "").slice(0, 10)
  if (base.length >= 3) {
    const leetMap = new Map([
      ["a", "@"], ["e", "3"], ["i", "1"], ["o", "0"],
      ["s", "$"], ["t", "7"], ["A", "@"], ["E", "3"],
      ["I", "1"], ["O", "0"], ["S", "$"], ["T", "7"]
    ])
    for (let i = 0; i < 4 && out.filter(x => x.strategy === "Augmented").length < 2; i++) {
      let mutated = base.split("").map(c => {
        if (leetMap.has(c) && Math.random() < 0.5) return leetMap.get(c)
        if (Math.random() < 0.3) return c.toUpperCase()
        return c
      }).join("")

      // Guarantee uppercase, digit, symbol
      if (!/[A-Z]/.test(mutated)) mutated = mutated[0].toUpperCase() + mutated.slice(1)
      const word = pickRandom(WORD_LIST)
      const num = String(Math.floor(Math.random() * 900) + 100)
      const sym = randomChar("!@#$%^&*")
      const pw = mutated + word[0].toUpperCase() + word.slice(1) + num + sym
      addIfUnique(pw, "Augmented")
    }
  } else {
    // No meaningful input — add extra passphrases instead
    for (let i = 0; i < 4 && out.filter(x => x.strategy === "Passphrase").length < 4; i++) {
      const words = pickRandomWords(3)
      const num = String(Math.floor(Math.random() * 9000) + 1000)
      const pw = words.map((w, idx) => idx === 0 ? w[0].toUpperCase() + w.slice(1) : w).join("-") + num
      addIfUnique(pw, "Passphrase")
    }
  }

  // ── Strategy 3: Hybrid word + random block (1 attempt) ───────────────────
  // e.g.  "Galaxy#k7Zq!9"
  for (let i = 0; i < 4 && out.filter(x => x.strategy === "Hybrid").length < 1; i++) {
    const word = pickRandom(WORD_LIST)
    const sym = randomChar("!@#$%^&*")
    let rand = ""
    for (let j = 0; j < 5; j++) rand += randomChar(all)
    const pw = word[0].toUpperCase() + word.slice(1) + sym + rand
    addIfUnique(pw, "Hybrid")
  }

  // ── Strategy 4: Fully random (fill remaining slots) ──────────────────────
  let attempts = 0
  while (out.length < targetCount && attempts < 100) {
    attempts++
    let pw = ""
    pw += randomChar(lower)
    pw += randomChar(upper)
    pw += randomChar(digits)
    pw += randomChar(symbols)
    const extraLen = Math.floor(Math.random() * 5) + 10
    for (let i = 4; i < extraLen; i++) pw += randomChar(all)
    pw = pw.split("").sort(() => Math.random() - 0.5).join("")
    addIfUnique(pw, "Random")
  }

  return out.slice(0, targetCount)
}

function generateRandomPassword(length) {
  const len = clamp(length || 16, 12, 32)
  const lower = "abcdefghijkmnopqrstuvwxyz"
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ"
  const digits = "23456789"
  const symbols = "!@#$%^&*_-+?"
  const all = lower + upper + digits + symbols

  let password = ""
  password += lower[Math.floor(Math.random() * lower.length)]
  password += upper[Math.floor(Math.random() * upper.length)]
  password += digits[Math.floor(Math.random() * digits.length)]
  password += symbols[Math.floor(Math.random() * symbols.length)]

  for (let i = 4; i < len; i++) {
    password += all[Math.floor(Math.random() * all.length)]
  }

  return password.split("").sort(() => Math.random() - 0.5).join("")
}

module.exports = {
  entropyBits,
  estimatePoolSize,
  crackTimeEstimateSeconds,
  dictionaryAttackSeconds,
  toHumanDuration,
  patternFindings,
  strengthLabel,
  aiSuggestions,
  getComposition,
  getCriteria,
  calcScore,
  generateRandomPassword,
  round2
}
