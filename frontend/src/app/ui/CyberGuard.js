"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import clsx from "clsx"
import { analyzePassword, generatePasswords, fetchStats, fetchAIAnalysis } from "@/lib/api"

const STRENGTH_CONFIG = {
  Strong: { color: "text-emerald-400", bar: "bg-emerald-500", ring: "ring-emerald-500/30", bg: "bg-emerald-500/10", width: "w-full" },
  Medium: { color: "text-amber-400", bar: "bg-amber-500", ring: "ring-amber-500/30", bg: "bg-amber-500/10", width: "w-2/3" },
  Weak: { color: "text-rose-400", bar: "bg-rose-500", ring: "ring-rose-500/30", bg: "bg-rose-500/10", width: "w-1/3" }
}

const RISK_CONFIG = {
  Critical: { color: "text-rose-400",   bg: "bg-rose-500/10",   border: "border-rose-500/30",   dot: "bg-rose-500"   },
  High:     { color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/30", dot: "bg-orange-500" },
  Medium:   { color: "text-amber-400",  bg: "bg-amber-500/10",  border: "border-amber-500/30",  dot: "bg-amber-500"  },
  Low:      { color: "text-emerald-400",bg: "bg-emerald-500/10",border: "border-emerald-500/30",dot: "bg-emerald-500"}
}

const STRATEGY_CONFIG = {
  Passphrase: { bg: "bg-violet-500/15", text: "text-violet-400", border: "border-violet-500/30" },
  Augmented:  { bg: "bg-amber-500/15",  text: "text-amber-400",  border: "border-amber-500/30"  },
  Hybrid:     { bg: "bg-sky-500/15",    text: "text-sky-400",    border: "border-sky-500/30"    },
  Random:     { bg: "bg-emerald-500/15",text: "text-emerald-400",border: "border-emerald-500/30"}
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  function handleCopy() {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }
  return (
    <button
      onClick={handleCopy}
      className="ml-2 shrink-0 rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200 transition"
    >
      {copied ? "Copied!" : "Copy"}
    </button>
  )
}

function CriteriaItem({ met, label }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className={clsx(
        "flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold transition-all",
        met ? "bg-emerald-500/20 text-emerald-400" : "bg-zinc-800 text-zinc-600"
      )}>
        {met ? "✓" : "✗"}
      </span>
      <span className={clsx("transition-colors", met ? "text-zinc-300" : "text-zinc-600")}>{label}</span>
    </div>
  )
}

function ScoreRing({ score }) {
  const r = 28
  const circ = 2 * Math.PI * r
  const filled = (score / 100) * circ
  const color = score >= 70 ? "#10b981" : score >= 40 ? "#f59e0b" : "#f43f5e"
  return (
    <svg width="72" height="72" viewBox="0 0 72 72" className="rotate-[-90deg]">
      <circle cx="36" cy="36" r={r} fill="none" stroke="#27272a" strokeWidth="6" />
      <circle
        cx="36" cy="36" r={r} fill="none"
        stroke={color} strokeWidth="6"
        strokeDasharray={`${filled} ${circ}`}
        strokeLinecap="round"
        style={{ transition: "stroke-dasharray 0.5s ease, stroke 0.4s ease" }}
      />
    </svg>
  )
}

function CompositionBar({ composition }) {
  const total = composition?.total || 1
  const bars = [
    { key: "lower",   label: "a–z", color: "bg-blue-500",    value: composition?.lower   || 0 },
    { key: "upper",   label: "A–Z", color: "bg-purple-500",  value: composition?.upper   || 0 },
    { key: "digits",  label: "0–9", color: "bg-amber-500",   value: composition?.digits  || 0 },
    { key: "symbols", label: "#!@", color: "bg-emerald-500", value: composition?.symbols || 0 }
  ]
  return (
    <div>
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-800">
        {bars.map((b) => (
          <div
            key={b.key}
            className={clsx("h-full transition-all", b.color)}
            style={{ width: `${(b.value / total) * 100}%` }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex gap-3">
        {bars.map((b) => (
          <div key={b.key} className="flex items-center gap-1 text-[10px] text-zinc-500">
            <span className={clsx("h-2 w-2 rounded-full", b.color)} />
            {b.label} ({b.value})
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Crack time comparison card showing both brute-force and dictionary attack times.
 * The dictionary attack time demonstrates how predictable patterns are exploited.
 */
function CrackTimePanel({ bruteForce, dictionary }) {
  if (!bruteForce && !dictionary) return null

  const isSameTime = bruteForce === dictionary
  const dictFaster = dictionary && dictionary !== bruteForce

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
      <div className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-3">Attack Crack Time</div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-zinc-600 mb-1">Brute Force</div>
          <div className="text-base font-black text-zinc-100 leading-tight">{bruteForce || "—"}</div>
          <div className="mt-1 text-[10px] text-zinc-600">10B guesses/sec</div>
        </div>
        <div className={clsx(
          "rounded-xl border p-3",
          dictFaster ? "border-rose-800/50 bg-rose-950/20" : "border-zinc-800 bg-zinc-950/60"
        )}>
          <div className={clsx(
            "text-[10px] font-semibold uppercase tracking-widest mb-1",
            dictFaster ? "text-rose-500" : "text-zinc-600"
          )}>
            Dictionary Attack
          </div>
          <div className={clsx("text-base font-black leading-tight", dictFaster ? "text-rose-300" : "text-zinc-100")}>
            {dictionary || "—"}
          </div>
          <div className={clsx("mt-1 text-[10px]", dictFaster ? "text-rose-700" : "text-zinc-600")}>
            {isSameTime ? "no speedup (random)" : "wordlist + mutations"}
          </div>
        </div>
      </div>
      {dictFaster && !isSameTime && (
        <p className="mt-3 text-[10px] text-zinc-600">
          Dictionary attack is faster because the password contains predictable patterns.
          Attackers run wordlists with common mutations (leet speak, appended numbers, etc.) before brute force.
        </p>
      )}
      {isSameTime && (
        <p className="mt-3 text-[10px] text-zinc-600">
          No dictionary speedup — password appears random enough to resist wordlist attacks.
        </p>
      )}
    </div>
  )
}

export default function CyberGuard() {
  const [password, setPassword]         = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [result, setResult]             = useState(null)
  const [loading, setLoading]           = useState(false)
  const [error, setError]               = useState("")
  const [genLoading, setGenLoading]     = useState(false)
  const [genList, setGenList]           = useState([])
  const [breachCount, setBreachCount]   = useState(null)
  const [activeFilter, setActiveFilter] = useState(null)
  const [aiResult, setAiResult]         = useState(null)
  const [aiLoading, setAiLoading]       = useState(false)
  const [aiError, setAiError]           = useState("")
  const abortRef    = useRef(null)
  const aiAbortRef  = useRef(null)

  // Fetch live breach count from backend on mount
  useEffect(() => {
    fetchStats()
      .then((d) => setBreachCount(d?.breachCount ?? null))
      .catch(() => setBreachCount(null))
  }, [])

  const strength = result?.strength || "Weak"
  const cfg = STRENGTH_CONFIG[strength]
  const score = result?.score || 0

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort()
    setError("")
    if (!password) { setResult(null); setLoading(false); return }

    const ac = new AbortController()
    abortRef.current = ac
    setLoading(true)

    const timer = setTimeout(async () => {
      try {
        const data = await analyzePassword(password, ac.signal)
        setResult(data)
        setError("")
      } catch (e) {
        if (e?.name === "AbortError") return
        setResult(null)
        setError("Cannot reach backend. Make sure it is running on port 8080.")
      } finally {
        setLoading(false)
      }
    }, 300)

    return () => { clearTimeout(timer); ac.abort() }
  }, [password])

  const handleGenerate = useCallback(async () => {
    setGenLoading(true)
    setActiveFilter(null)
    try {
      // Pass the current password as seed so Augmented suggestions mutate what the user typed
      const data = await generatePasswords(6, password)
      setGenList(data?.passwords || [])
    } catch {
      setGenList([])
    } finally {
      setGenLoading(false)
    }
  }, [password])

  const handleAIAnalyze = useCallback(async () => {
    if (!password) return
    if (aiAbortRef.current) aiAbortRef.current.abort()
    const ac = new AbortController()
    aiAbortRef.current = ac
    setAiLoading(true)
    setAiError("")
    setAiResult(null)
    try {
      const data = await fetchAIAnalysis(password, ac.signal)
      setAiResult(data)
    } catch (e) {
      if (e?.name === "AbortError") return
      setAiError(e?.message || "AI analysis failed. Check your GROQ_API_KEY.")
    } finally {
      setAiLoading(false)
    }
  }, [password])

  // Clear AI result when password changes so stale analysis isn't shown
  useEffect(() => { setAiResult(null); setAiError("") }, [password])

  const criteria = result?.criteria || {}
  const criteriaItems = [
    { key: "minLength",   label: "At least 12 characters" },
    { key: "hasUpper",   label: "Uppercase letter (A–Z)" },
    { key: "hasLower",   label: "Lowercase letter (a–z)" },
    { key: "hasDigit",   label: "Number (0–9)" },
    { key: "hasSymbol",  label: "Special character (!@#…)" },
    { key: "notBreached",label: "Not in breach database" },
    { key: "noPatterns", label: "No predictable patterns" }
  ]

  // genList items now carry { password, strategy, ... } from the updated generate route
  const rawSuggestions = genList.length
    ? genList
    : (result?.suggestions || [])

  // Apply strategy filter (null = show all)
  const filteredSuggestions = activeFilter
    ? rawSuggestions.filter((s) => (s.strategy || "Random") === activeFilter)
    : rawSuggestions

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">

        {/* ── Header ── */}
        <header className="mb-8 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500 font-black text-zinc-950 text-base shadow-lg shadow-emerald-500/20">
              CG
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight">CyberGuard</h1>
              <p className="text-xs text-zinc-500">Password strength · breach detection · smart suggestions</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-500">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            {breachCount !== null
              ? `${breachCount.toLocaleString()} breached passwords loaded`
              : "Backend connected"}
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-3">

          {/* ── Left / Main Column ── */}
          <div className="lg:col-span-2 flex flex-col gap-5">

            {/* Password input card */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <div className="flex items-start justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-bold text-zinc-100">Analyze your password</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">Results appear as you type. Nothing is stored.</p>
                </div>
                {password && (
                  <div className={clsx("flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-bold ring-1", cfg.bg, cfg.color, cfg.ring)}>
                    {strength}
                  </div>
                )}
              </div>

              <label className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Password</label>
              <div className="mt-2 flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Type or paste a password…"
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-3 pr-20 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-emerald-500 transition font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500 hover:text-zinc-300 transition"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {password && <CopyButton text={password} />}
              </div>

              <div className="mt-3 h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
                <div className={clsx("h-full rounded-full transition-all duration-500", cfg.bar, password ? cfg.width : "w-0")} />
              </div>
              <div className="mt-1.5 flex justify-between text-xs text-zinc-600">
                <span>{loading ? "Analyzing…" : error ? "Error" : result ? "Analysis complete" : "Start typing"}</span>
                <span>{password.length} / 256 chars</span>
              </div>

              {error && (
                <div className="mt-3 rounded-xl border border-rose-800 bg-rose-950/50 px-3 py-2 text-xs text-rose-400">
                  {error}
                </div>
              )}
            </div>

            {/* Score / Entropy / Crack time cards */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 flex flex-col items-center gap-2">
                <div className="relative flex items-center justify-center">
                  <ScoreRing score={password ? score : 0} />
                  <span className="absolute text-lg font-black text-zinc-100">{password ? score : "—"}</span>
                </div>
                <div className="text-xs font-semibold text-zinc-400">Security Score</div>
                <div className="text-[10px] text-zinc-600">out of 100</div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
                <div className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-2">Entropy</div>
                <div className="text-3xl font-black text-zinc-100">{result ? result.entropyBits : "—"}</div>
                <div className="text-xs text-zinc-600 mt-1">bits of randomness</div>
                <div className="mt-3 text-[10px] text-zinc-700">Higher = harder to crack by brute force</div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
                <div className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-2">Brute Force</div>
                <div className="text-xl font-black text-zinc-100 leading-tight">{result ? result.crackTimeHuman : "—"}</div>
                <div className="mt-1 text-[10px] text-zinc-600">at 10 billion guesses/sec</div>
                <div className="mt-3 text-[10px] text-zinc-700">Assumes modern GPU attack</div>
              </div>
            </div>

            {/* Dictionary vs Brute-Force attack comparison */}
            {result && (
              <CrackTimePanel
                bruteForce={result.crackTimeHuman}
                dictionary={result.dictCrackTimeHuman}
              />
            )}

            {/* Character composition */}
            {result?.composition && (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
                <div className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-3">Character Composition</div>
                <CompositionBar composition={result.composition} />
              </div>
            )}

            {/* Warnings */}
            {result?.warnings?.length > 0 && (
              <div className="rounded-2xl border border-rose-900/50 bg-rose-950/20 p-5">
                <div className="text-xs font-semibold uppercase tracking-widest text-rose-500 mb-3">Warnings</div>
                <ul className="space-y-2">
                  {result.warnings.map((w) => (
                    <li key={w} className="flex items-start gap-2 text-sm text-rose-300">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                      {w}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result && !result.warnings?.length && (
              <div className="rounded-2xl border border-emerald-900/50 bg-emerald-950/20 p-4 text-sm text-emerald-400 font-medium flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                No warnings detected — looking good!
              </div>
            )}

            {/* ── AI Analysis Panel ── */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-widest text-zinc-500">AI Security Analysis</span>
                    <span className="rounded-md border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-violet-400">
                      Groq · Llama 3.1
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-600 mt-0.5">Password metadata only — your password is never sent to the AI</p>
                </div>
                <button
                  onClick={handleAIAnalyze}
                  disabled={!password || aiLoading}
                  className="rounded-lg border border-violet-700/50 bg-violet-900/30 px-3 py-1.5 text-xs font-semibold text-violet-300 hover:bg-violet-800/40 hover:text-violet-100 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {aiLoading ? (
                    <span className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full border-2 border-violet-400 border-t-transparent animate-spin" />
                      Analysing…
                    </span>
                  ) : "Analyse with AI"}
                </button>
              </div>

              {/* Error */}
              {aiError && (
                <div className="rounded-xl border border-rose-800 bg-rose-950/40 px-3 py-2.5 text-xs text-rose-400">
                  {aiError}
                </div>
              )}

              {/* Empty state */}
              {!aiResult && !aiLoading && !aiError && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 px-4 py-6 text-center">
                  <p className="text-xs text-zinc-600">
                    {password ? "Click \"Analyse with AI\" for a personalised security report" : "Type a password first, then run AI analysis"}
                  </p>
                </div>
              )}

              {/* Loading skeleton */}
              {aiLoading && (
                <div className="space-y-3 animate-pulse">
                  <div className="h-4 w-3/4 rounded bg-zinc-800" />
                  <div className="h-3 w-full rounded bg-zinc-800" />
                  <div className="h-3 w-5/6 rounded bg-zinc-800" />
                  <div className="mt-4 h-3 w-1/2 rounded bg-zinc-800" />
                  <div className="h-3 w-2/3 rounded bg-zinc-800" />
                </div>
              )}

              {/* AI Result */}
              {aiResult && !aiLoading && (() => {
                const rCfg = RISK_CONFIG[aiResult.riskLevel] || RISK_CONFIG.Medium
                return (
                  <div className="space-y-4">
                    {/* Risk badge + verdict */}
                    <div className={clsx("flex items-start gap-3 rounded-xl border p-3", rCfg.bg, rCfg.border)}>
                      <span className={clsx("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", rCfg.dot)} />
                      <div>
                        <span className={clsx("text-xs font-bold uppercase tracking-widest", rCfg.color)}>
                          Risk: {aiResult.riskLevel}
                        </span>
                        <p className={clsx("mt-1 text-sm font-medium leading-snug", rCfg.color)}>
                          {aiResult.verdict}
                        </p>
                      </div>
                    </div>

                    {/* Assessment */}
                    {aiResult.assessment && (
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        {aiResult.assessment}
                      </p>
                    )}

                    <div className="grid sm:grid-cols-2 gap-3">
                      {/* Weaknesses */}
                      {aiResult.weaknesses?.length > 0 && (
                        <div className="rounded-xl border border-rose-900/40 bg-rose-950/10 p-3">
                          <div className="text-[10px] font-semibold uppercase tracking-widest text-rose-500 mb-2">Weaknesses</div>
                          <ul className="space-y-1.5">
                            {aiResult.weaknesses.map((w, i) => (
                              <li key={i} className="flex items-start gap-2 text-xs text-rose-300">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                                {w}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Tips */}
                      {aiResult.tips?.length > 0 && (
                        <div className="rounded-xl border border-emerald-900/40 bg-emerald-950/10 p-3">
                          <div className="text-[10px] font-semibold uppercase tracking-widest text-emerald-500 mb-2">Recommendations</div>
                          <ul className="space-y-1.5">
                            {aiResult.tips.map((t, i) => (
                              <li key={i} className="flex items-start gap-2 text-xs text-emerald-300">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                                {t}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Privacy note */}
                    <p className="text-[10px] text-zinc-700">
                      {aiResult.privacyNote}
                    </p>
                  </div>
                )
              })()}
            </div>

          </div>

          {/* ── Right Column ── */}
          <div className="flex flex-col gap-5">

            {/* Security checklist */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
              <div className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-3">Security Checklist</div>
              <div className="space-y-2.5">
                {criteriaItems.map((item) => (
                  <CriteriaItem key={item.key} met={!!criteria[item.key]} label={item.label} />
                ))}
              </div>
            </div>

            {/* Breach check */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
              <div className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-1">Breach Check</div>
              {result ? (
                result.breached ? (
                  <div className="mt-2 flex items-center gap-2 rounded-xl border border-rose-800 bg-rose-950/40 px-3 py-2.5">
                    <span className="h-2 w-2 rounded-full bg-rose-500 shrink-0" />
                    <span className="text-sm text-rose-300 font-medium">Found in breach list</span>
                  </div>
                ) : (
                  <div className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-800 bg-emerald-950/40 px-3 py-2.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                    <span className="text-sm text-emerald-300 font-medium">Not in breach list</span>
                  </div>
                )
              ) : (
                <div className="mt-2 text-sm text-zinc-600">—</div>
              )}
              {breachCount !== null && (
                <p className="mt-2 text-[10px] text-zinc-600">
                  Checked against {breachCount.toLocaleString()} known compromised passwords
                </p>
              )}
            </div>

            {/* Smart suggestions */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                  Smart Suggestions
                </div>
                <button
                  onClick={handleGenerate}
                  disabled={genLoading}
                  className="rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-700 transition disabled:opacity-50"
                >
                  {genLoading ? "…" : "Generate"}
                </button>
              </div>

              {/* Strategy filter tabs — click to filter, click again to show all */}
              <div className="mb-3 flex flex-wrap gap-1.5">
                {["Passphrase", "Augmented", "Hybrid", "Random"].map((s) => {
                  const c = STRATEGY_CONFIG[s]
                  const isActive = activeFilter === s
                  const hasItems = rawSuggestions.some((r) => (r.strategy || "Random") === s)
                  return (
                    <button
                      key={s}
                      onClick={() => setActiveFilter(isActive ? null : s)}
                      disabled={!hasItems}
                      className={clsx(
                        "rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide transition",
                        c.bg, c.text, c.border,
                        isActive ? "ring-1 ring-offset-1 ring-offset-zinc-900 opacity-100" : "opacity-60 hover:opacity-100",
                        !hasItems && "cursor-not-allowed opacity-25"
                      )}
                      style={isActive ? { ringColor: "currentColor" } : {}}
                    >
                      {s}
                    </button>
                  )
                })}
                {activeFilter && (
                  <button
                    onClick={() => setActiveFilter(null)}
                    className="rounded-md border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-zinc-400 hover:text-zinc-200 transition"
                  >
                    × All
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {filteredSuggestions.map((s) => {
                  const pw = typeof s === "string" ? s : s.password
                  const strategy = typeof s === "string" ? "Random" : (s.strategy || "Random")
                  const stratCfg = STRATEGY_CONFIG[strategy] || STRATEGY_CONFIG.Random
                  return (
                    <div
                      key={pw}
                      className="group flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 hover:border-zinc-700 transition"
                    >
                      <div className="flex flex-col min-w-0">
                        <button
                          type="button"
                          onClick={() => { setPassword(pw); setGenList([]) }}
                          className="font-mono text-xs text-zinc-300 text-left group-hover:text-zinc-100 transition truncate"
                        >
                          {pw}
                        </button>
                        <span className={clsx("mt-0.5 text-[9px] font-semibold uppercase tracking-wide", stratCfg.text)}>
                          {strategy}
                        </span>
                      </div>
                      <CopyButton text={pw} />
                    </div>
                  )
                })}

                {rawSuggestions.length === 0 && (
                  <div className="text-xs text-zinc-600 text-center py-4">
                    Type a password or click Generate
                  </div>
                )}

                {rawSuggestions.length > 0 && filteredSuggestions.length === 0 && (
                  <div className="text-xs text-zinc-600 text-center py-4">
                    No {activeFilter} suggestions — click Generate for more
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <footer className="mt-8 text-center text-xs text-zinc-700">
          CyberGuard evaluates strength via entropy & pattern analysis — always use a password manager for real accounts.
        </footer>
      </div>
    </div>
  )
}
