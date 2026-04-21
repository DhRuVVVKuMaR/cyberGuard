require("dotenv").config()

const express = require("express")
const helmet = require("helmet")
const cors = require("cors")
const { connectDb } = require("./db")
const { PORT, FRONTEND_ORIGIN } = require("./config")
const analyzeRoutes   = require("./routes/analyze")
const generateRoutes  = require("./routes/generate")
const aiAnalyzeRoutes = require("./routes/aiAnalyze")
const { loadBreachSet } = require("./utils/breachCache")

async function main() {
  // Log GROQ key status at startup so we can confirm it loaded correctly
  const _fs   = require("fs")
  const _path = require("path")
  try {
    const _env  = _fs.readFileSync(_path.resolve(__dirname, "../.env"), "utf8")
    const _match = _env.match(/^GROQ_API_KEY\s*=\s*(.+)$/m)
    const _key = _match ? _match[1].trim() : "NOT FOUND"
    process.stdout.write(`GROQ key from file: ${_key.slice(0, 10)}...\n`)
  } catch (e) {
    process.stdout.write(`GROQ key read error: ${e.message}\n`)
  }

  process.stdout.write("Connecting to MongoDB...\n")
  await connectDb()
  process.stdout.write("MongoDB connected.\n")

  const info = await loadBreachSet()
  process.stdout.write(`Breach cache loaded: ${info.size} passwords.\n`)

  const app = express()

  app.use(helmet())
  app.use(
    cors({
      origin: true,
      credentials: false
    })
  )
  app.use(express.json({ limit: "10kb" }))

  app.use((req, res, next) => {
    process.stdout.write(`${req.method} ${req.url}\n`)
    next()
  })

  app.get("/health", (req, res) => {
    res.json({ ok: true })
  })

  app.get("/api/stats", (req, res) => {
    const { getCacheInfo } = require("./utils/breachCache")
    const info = getCacheInfo()
    res.json({ breachCount: info.size, loaded: info.loaded })
  })

  app.get("/api/ai-status", (req, res) => {
    const path = require("path")
    const fs   = require("fs")
    const envPath = path.resolve(__dirname, "../.env")
    let key = ""
    try {
      const content = fs.readFileSync(envPath, "utf8")
      const match = content.match(/^GROQ_API_KEY\s*=\s*(.+)$/m)
      if (match) key = match[1].trim().replace(/^["']|["']$/g, "")
    } catch (_) {}
    if (!key) key = process.env.GROQ_API_KEY || ""
    res.json({
      configured: !!key && key !== "your_groq_api_key_here",
      keyPreview: key ? key.slice(0, 8) + "…" : "NOT SET",
      envPath
    })
  })

  app.use("/api", analyzeRoutes)
  app.use("/api", generateRoutes)
  app.use("/api", aiAnalyzeRoutes)

  app.use((req, res) => {
    res.status(404).json({ error: "Not found" })
  })

  app.use((err, req, res, next) => {
    if (err && err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Invalid JSON body" })
    }
    const status = (err && err.status) || 500
    const message = (err && err.message) || "Internal server error"
    res.status(status).json({ error: message })
  })

  app.listen(PORT, () => {
    process.stdout.write(`CyberGuard backend running on http://localhost:${PORT}\n`)
    process.stdout.write(`Health: http://localhost:${PORT}/health\n`)
    process.stdout.write(`Analyze: POST http://localhost:${PORT}/api/analyze\n`)
  })
}

main().catch((err) => {
  process.stderr.write(String(err && err.stack ? err.stack : err) + "\n")
  process.exit(1)
})
