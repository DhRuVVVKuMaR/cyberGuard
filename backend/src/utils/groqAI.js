const Groq = require("groq-sdk")
const path = require("path")
const fs   = require("fs")

const ENV_PATH = path.resolve(__dirname, "../../.env")

/** Reads GROQ_API_KEY directly from the .env file every time — never stale. */
function readApiKey() {
  // 1. Try reading directly from the .env file (always fresh)
  try {
    const content = fs.readFileSync(ENV_PATH, "utf8")
    const match = content.match(/^GROQ_API_KEY\s*=\s*(.+)$/m)
    if (match) {
      const key = match[1].trim().replace(/^["']|["']$/g, "")
      if (key && key !== "your_groq_api_key_here") return key
    }
  } catch (_) {}

  // 2. Fall back to process.env
  const fromEnv = process.env.GROQ_API_KEY
  if (fromEnv && fromEnv !== "your_groq_api_key_here") return fromEnv

  return null
}

/**
 * Privacy-preserving AI analysis.
 *
 * IMPORTANT: The actual password is NEVER sent to the Groq API.
 * Only computed metadata (entropy, length, patterns, composition) is transmitted.
 * This means the user's password stays on-premises while still getting
 * meaningful AI-powered security advice — a real-world best practice.
 */
function buildPrompt({ length, entropyBits, strength, patterns, composition, breached, crackTimeHuman, dictCrackTimeHuman }) {
  const compParts = []
  if (composition.lower)   compParts.push(`${composition.lower} lowercase`)
  if (composition.upper)   compParts.push(`${composition.upper} uppercase`)
  if (composition.digits)  compParts.push(`${composition.digits} digits`)
  if (composition.symbols) compParts.push(`${composition.symbols} symbols`)

  const patternDesc = patterns.length
    ? patterns.map(p => p.replace(/_/g, " ")).join(", ")
    : "none detected"

  return `You are a senior cybersecurity expert. Analyze this password's security metadata and give actionable advice.

PASSWORD METADATA (the actual password is NOT included for privacy):
- Length: ${length} characters
- Entropy: ${entropyBits} bits
- Strength rating: ${strength}
- Patterns detected: ${patternDesc}
- Character composition: ${compParts.join(", ") || "unknown"}
- Found in known breach databases: ${breached ? "YES — critically compromised" : "No"}
- Brute force crack time: ${crackTimeHuman}
- Dictionary attack crack time: ${dictCrackTimeHuman}

Respond ONLY with a valid JSON object in this exact structure (no markdown, no explanation outside JSON):
{
  "verdict": "one punchy sentence summarizing the overall security level",
  "assessment": "2-3 sentences explaining the key security issues or strengths",
  "weaknesses": ["specific weakness 1", "specific weakness 2", "specific weakness 3"],
  "tips": ["actionable tip 1", "actionable tip 2", "actionable tip 3"],
  "riskLevel": "Critical" | "High" | "Medium" | "Low"
}`
}

async function getAIAnalysis(metadata) {
  const apiKey = readApiKey()
  if (!apiKey) {
    throw new Error("GROQ_API_KEY not configured")
  }

  const groq = new Groq({ apiKey })

  const chatCompletion = await groq.chat.completions.create({
    model: "llama-3.1-8b-instant",
    messages: [
      {
        role: "system",
        content: "You are a senior cybersecurity expert. You respond ONLY with valid JSON. No markdown code blocks, no extra text."
      },
      {
        role: "user",
        content: buildPrompt(metadata)
      }
    ],
    temperature: 0.4,
    max_tokens: 512,
    response_format: { type: "json_object" }
  })

  const raw = chatCompletion.choices[0]?.message?.content || "{}"

  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error("AI returned invalid JSON")
  }

  // Validate and sanitise shape
  return {
    verdict:    String(parsed.verdict    || "Analysis unavailable"),
    assessment: String(parsed.assessment || ""),
    weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.slice(0, 4).map(String) : [],
    tips:       Array.isArray(parsed.tips)       ? parsed.tips.slice(0, 4).map(String)       : [],
    riskLevel:  ["Critical", "High", "Medium", "Low"].includes(parsed.riskLevel)
                  ? parsed.riskLevel
                  : "Medium"
  }
}

module.exports = { getAIAnalysis }
