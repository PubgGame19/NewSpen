/**
 * Local check for api/gemini.js.
 * Run: node scripts/test-gemini-proxy.mjs
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import handler from '../api/gemini.js'

const envPath = path.join(process.cwd(), '.env')
for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
  const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim())
  if (match) process.env[match[1]] = match[2]
}

// Generation checks run with user checking off, so no Firebase token is needed.
const webKey = process.env.VITE_FIREBASE_API_KEY
process.env.FIREBASE_WEB_API_KEY = ''
process.env.VITE_FIREBASE_API_KEY = ''

const server = http.createServer((req, res) => handler(req, res))
await new Promise((resolve) => server.listen(5191, '127.0.0.1', resolve))
const base = 'http://127.0.0.1:5191'

async function call(pathname = '/api/gemini', options = {}) {
  const res = await fetch(base + pathname, options)
  const body = await res.json().catch(() => ({}))
  return { status: res.status, body }
}

const results = []
function record(name, passed, detail) {
  results.push({ name, passed, detail })
}

// 1. health probe
const health = await call()
record('GET reports the service as available', health.status === 200 && health.body.available === true, health)

// 2. real generation through the proxy
const ok = await call('/api/gemini', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ prompt: 'Reply with the single word: READY', maxOutputTokens: 20 }),
})
record('POST returns Gemini text', ok.status === 200 && typeof ok.body.text === 'string' && ok.body.text.length > 0, ok)

// 3. rejects an empty prompt
const empty = await call('/api/gemini', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ prompt: '   ' }),
})
record('rejects an empty prompt with 400', empty.status === 400, empty)

// 4. rejects an unknown method
const put = await call('/api/gemini', { method: 'PUT' })
record('rejects PUT with 405', put.status === 405, put)

// 5. refuses a bad sign-in token when one is sent
process.env.VITE_FIREBASE_API_KEY = webKey
const unauth = await call('/api/gemini', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer not-a-real-token' },
  body: JSON.stringify({ prompt: 'Reply with READY' }),
})
record('refuses a bad sign-in token with 401', unauth.status === 401, unauth)

// 6. serves a visitor who has no Firebase token (the app session is local)
const anonymous = await call('/api/gemini', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ prompt: 'Reply with the single word: READY', maxOutputTokens: 20 }),
})
record('serves a visitor with no token', anonymous.status === 200 && Boolean(anonymous.body.text), anonymous)

// 7. keeps the context of earlier chat turns
const followUp = await call('/api/gemini', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    prompt: 'Which animal did I mention? Reply with one word.',
    history: [
      { role: 'user', text: 'My biggest expense is hamster food.' },
      { role: 'ai', text: 'Noted, hamster food is your top cost.' },
    ],
    maxOutputTokens: 30,
  }),
})
record(
  'uses the earlier chat turns',
  followUp.status === 200 && /hamster/i.test(followUp.body.text || ''),
  followUp,
)

server.close()

let failed = 0
for (const r of results) {
  if (!r.passed) failed += 1
  console.log(`${r.passed ? 'PASS' : 'FAIL'} — ${r.name}`)
  if (!r.passed) console.log('   ', JSON.stringify(r.detail).slice(0, 300))
}
console.log(`\n${results.length - failed}/${results.length} checks passed`)
process.exit(failed === 0 ? 0 : 1)
