/**
 * ------------------------------------------------------------------
 *  SPENANCE — Gemini server proxy
 *  Runs on Vercel as a serverless function (POST /api/gemini).
 *  The Gemini API key lives only in the server environment, so it is
 *  never shipped to the browser.
 * ------------------------------------------------------------------
 */

const MODEL_ALLOWLIST = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash']
const DEFAULT_MODEL = MODEL_ALLOWLIST[0]
const MAX_PROMPT_CHARS = 14000
const MAX_OUTPUT_TOKENS = 1600
const MAX_HISTORY_TURNS = 8
const MAX_HISTORY_CHARS = 600
const UPSTREAM_TIMEOUT_MS = 15000
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
const RATE_LIMIT_MAX = 20
const FIREBASE_LOOKUP_URL =
  'https://identitytoolkit.googleapis.com/v1/accounts:lookup'

function geminiKey() {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim()
}

/** The public Firebase web key. It is safe to expose; it only identifies the project. */
function firebaseWebKey() {
  return (process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY || '').trim()
}

/**
 * The app session is kept in browser storage, so most visitors have no
 * Firebase ID token. They get a per-IP quota instead of a hard refusal.
 * The count lives in memory, so each server instance keeps its own count.
 */
const rateBuckets = new Map()

function clientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for']
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded
  return String(raw || req.headers?.['x-real-ip'] || 'unknown').split(',')[0].trim()
}

function checkRateLimit(req) {
  const now = Date.now()
  const ip = clientIp(req)
  const hits = (rateBuckets.get(ip) || []).filter((time) => now - time < RATE_LIMIT_WINDOW_MS)

  if (hits.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, hits)
    const waitMs = RATE_LIMIT_WINDOW_MS - (now - hits[0])
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000)) }
  }

  hits.push(now)
  rateBuckets.set(ip, hits)

  if (rateBuckets.size > 5000) {
    for (const [key, times] of rateBuckets) {
      if (!times.some((time) => now - time < RATE_LIMIT_WINDOW_MS)) rateBuckets.delete(key)
    }
  }

  return { ok: true, remaining: RATE_LIMIT_MAX - hits.length }
}

function readJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body)
  }
  return new Promise((resolve, reject) => {
    let raw = ''
    let tooLarge = false
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 100000) {
        tooLarge = true
        req.destroy()
      }
    })
    req.on('end', () => {
      if (tooLarge) return reject(new Error('Request body is too large.'))
      if (typeof req.body === 'string' && req.body.length) {
        try {
          return resolve(JSON.parse(req.body))
        } catch {
          return reject(new Error('Request body is not valid JSON.'))
        }
      }
      if (!raw) return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch {
        reject(new Error('Request body is not valid JSON.'))
      }
    })
    req.on('error', reject)
  })
}

function send(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

/** Returns true when the caller sent a Firebase ID token that belongs to this project. */
async function hasValidFirebaseToken(req, webKey) {
  const header = req.headers?.authorization || req.headers?.Authorization || ''
  const match = /^Bearer\s+(.+)$/i.exec(String(header))
  if (!match) return false
  const idToken = match[1].trim()
  if (!idToken) return false

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(`${FIREBASE_LOOKUP_URL}?key=${encodeURIComponent(webKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      signal: controller.signal,
    })
    if (!res.ok) return false
    const data = await res.json()
    return Array.isArray(data.users) && data.users.length > 0
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Builds the Gemini conversation from the earlier chat turns plus the new
 * question, so follow-ups like "and how?" keep their context.
 */
function buildContents(prompt, history) {
  const contents = []

  for (const item of Array.isArray(history) ? history.slice(-MAX_HISTORY_TURNS) : []) {
    if (!item || typeof item.text !== 'string') continue
    const text = item.text.trim().slice(0, MAX_HISTORY_CHARS)
    if (!text) continue
    const role = item.role === 'user' ? 'user' : 'model'
    const last = contents[contents.length - 1]
    if (last && last.role === role) last.parts[0].text += `\n\n${text}`
    else contents.push({ role, parts: [{ text }] })
  }

  // Gemini needs the conversation to start with the user.
  while (contents.length && contents[0].role !== 'user') contents.shift()
  contents.push({ role: 'user', parts: [{ text: prompt }] })
  return contents
}

async function callGemini(contents, model, temperature, maxOutputTokens) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS)
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey())}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          generationConfig: { temperature, maxOutputTokens },
        }),
        signal: controller.signal,
      },
    )
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return { ok: false, status: res.status, message: data.error?.message || `HTTP ${res.status}` }
    }
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text || !text.trim()) return { ok: false, status: 502, message: 'Gemini returned an empty answer.' }
    return { ok: true, text: text.trim() }
  } catch (err) {
    const aborted = err?.name === 'AbortError'
    return {
      ok: false,
      status: aborted ? 504 : 502,
      message: aborted ? 'Gemini did not answer in time.' : err?.message || 'Gemini request failed.',
    }
  } finally {
    clearTimeout(timer)
  }
}

export default async function handler(req, res) {
  const key = geminiKey()
  const webKey = firebaseWebKey()

  if (req.method === 'GET' || req.method === 'HEAD') {
    return send(res, 200, {
      available: Boolean(key),
      authRequired: false,
      rateLimit: `${RATE_LIMIT_MAX} requests per ${RATE_LIMIT_WINDOW_MS / 60000} minutes per address`,
    })
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, HEAD, POST')
    return send(res, 405, { error: 'method_not_allowed', message: 'Use POST.' })
  }

  if (!key) {
    return send(res, 503, {
      error: 'ai_not_configured',
      message: 'GEMINI_API_KEY is not set on the server.',
    })
  }

  let body
  try {
    body = await readJsonBody(req)
  } catch (err) {
    return send(res, 400, { error: 'bad_request', message: err.message })
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : ''
  if (!prompt) {
    return send(res, 400, { error: 'bad_request', message: 'A prompt is required.' })
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    return send(res, 413, {
      error: 'prompt_too_long',
      message: `The prompt must be under ${MAX_PROMPT_CHARS} characters.`,
    })
  }

  const model = MODEL_ALLOWLIST.includes(body.model) ? body.model : DEFAULT_MODEL
  const temperature =
    typeof body.temperature === 'number' && body.temperature >= 0 && body.temperature <= 1
      ? body.temperature
      : 0.65
  const maxOutputTokens = Math.min(
    Number.isFinite(body.maxOutputTokens) && body.maxOutputTokens > 0
      ? Math.floor(body.maxOutputTokens)
      : 800,
    MAX_OUTPUT_TOKENS,
  )

  const limit = checkRateLimit(req)
  if (!limit.ok) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds))
    return send(res, 429, {
      error: 'rate_limited',
      message: 'Too many AI requests. Wait a few minutes and try again.',
    })
  }

  // A signed-in visitor sends a token; check it when it is there.
  const tokenHeader = req.headers?.authorization || req.headers?.Authorization || ''
  if (webKey && tokenHeader) {
    const verified = await hasValidFirebaseToken(req, webKey)
    if (!verified) {
      return send(res, 401, {
        error: 'unauthorized',
        message: 'Your sign-in token is not valid. Sign in again.',
      })
    }
  }

  const contents = buildContents(prompt, body.history)
  const result = await callGemini(contents, model, temperature, maxOutputTokens)
  if (!result.ok) {
    return send(res, result.status, { error: 'upstream_error', message: result.message })
  }
  return send(res, 200, { text: result.text, model })
}
