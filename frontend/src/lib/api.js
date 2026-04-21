const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") ||
  "http://localhost:8080"

export async function analyzePassword(password, signal) {
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password }),
    signal
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const msg = data && data.error ? data.error : "Request failed"
    const err = new Error(msg)
    err.status = res.status
    throw err
  }
  return data
}

export async function generatePasswords(count = 6, seed = "") {
  const params = new URLSearchParams({ count: String(count) })
  if (seed) params.set("seed", seed)
  const res = await fetch(`${API_BASE}/api/generate?${params}`)
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error || "Generate failed")
  return data
}

export async function fetchStats() {
  const res = await fetch(`${API_BASE}/api/stats`)
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error("Stats failed")
  return data
}

export async function fetchAIAnalysis(password, signal) {
  const res = await fetch(`${API_BASE}/api/ai-analyze`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password }),
    signal
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const msg = data?.error || "AI analysis failed"
    const err = new Error(msg)
    err.status = res.status
    throw err
  }
  return data
}

