/**
 * ------------------------------------------------------------------
 * SPENANCE — Google Gemini AI Integration
 * The browser calls /api/gemini, our own server function, which holds
 * the Gemini API key. No key is shipped to the browser.
 * Analyzes live transactions, budgets, cash flow & loans.
 * ------------------------------------------------------------------
 */

import { auth } from '../config/firebase'
import { generateSmartFinancialResponse } from './smartAdvisor'

const AI_ENDPOINT = '/api/gemini'
const CANDIDATE_MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash']
const REQUEST_TIMEOUT_MS = 16000

let aiStatus = { available: false, authRequired: false, checked: false }
let probePromise = null
const listeners = new Set()

function notify() {
  for (const listener of listeners) {
    try {
      listener(aiStatus)
    } catch {
      /* a bad listener must not break the others */
    }
  }
}

/** Cached answer to "is the AI service reachable right now?". */
export function getAiStatus() {
  return aiStatus
}

/** Convenience reader for components that only need the flag. */
export function isGeminiConfigured() {
  return aiStatus.available
}

/** Tell the UI when the answer to probeAiAvailability() changes. */
export function subscribeAiStatus(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Asks the server whether the AI service is live. Safe to call often:
 * the answer is cached until `force` is set.
 */
export function probeAiAvailability({ force = false } = {}) {
  if (typeof window === 'undefined') return Promise.resolve(false)
  if (probePromise && !force) return probePromise

  probePromise = fetch(AI_ENDPOINT, {
    method: 'GET',
    headers: { accept: 'application/json' },
    cache: 'no-store',
  })
    .then((response) => (response.ok ? response.json() : { available: false }))
    .then((data) => {
      aiStatus = {
        available: Boolean(data.available),
        authRequired: Boolean(data.authRequired),
        checked: true,
      }
      notify()
      return aiStatus.available
    })
    .catch(() => {
      aiStatus = { ...aiStatus, available: false, checked: true }
      notify()
      return false
    })

  return probePromise
}

function createTimeoutSignal(ms) {
  if (typeof AbortController === 'undefined') return { signal: undefined, cancel: () => {} }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  return { signal: controller.signal, cancel: () => clearTimeout(timer) }
}

/**
 * Sends the signed-in user's Firebase ID token, so the server can refuse
 * requests from anyone who is not signed in.
 */
async function authHeaders() {
  try {
    const user = auth?.currentUser
    if (!user) return {}
    const token = await user.getIdToken()
    return token ? { Authorization: `Bearer ${token}` } : {}
  } catch {
    return {}
  }
}

/**
 * Builds a structured financial context prompt with the user's live data.
 */
function buildFinancialPrompt(financialContext, userQuestion) {
  const {
    balance = 0,
    totalIncome = 0,
    totalExpenses = 0,
    netSavings = 0,
    savingsRate = 0,
    budgetTotal = 0,
    budgetRemaining = 0,
    budgetUsagePercent = 0,
    score = { total: 0 },
    loans = [],
    emiTotal = 0,
    transactions = [],
    categoryRows = [],
    userName = 'User',
  } = financialContext

  const activeLoans = loans.filter((l) => l.status !== 'Closed')
  const loanSummary = activeLoans.length
    ? activeLoans
        .map(
          (l) =>
            `- ${l.name} (${l.lender}): Outstanding ₹${l.outstanding}, Rate: ${l.interestRate}%, EMI: ₹${l.emi}, Next Due: ${l.nextPaymentDate}`,
        )
        .join('\n')
    : 'None (Debt-free)'

  const recentTxns = transactions.slice(0, 15).map(
    (t) =>
      `- ${t.date}: ${t.description} (${t.category}) | ${t.amount > 0 ? '+' : '-'}₹${Math.abs(t.amount)} via ${t.method || 'UPI'}`,
  ).join('\n') || 'No transactions recorded yet.'

  const categoryBudgets = categoryRows
    .map(
      (c) =>
        `- ${c.category}: Spent ₹${c.spent} of ₹${c.limit} (${c.usedPercent.toFixed(1)}% used)`,
    )
    .join('\n')

  return `
You are SPENANCE AI, an elite personal financial advisor and wealth coach.
You are analyzing the live financial portfolio of ${userName}.

CURRENT LIVE FINANCIAL SNAPSHOT (Amounts in INR ₹):
- Current Live Balance: ₹${balance.toLocaleString('en-IN')}
- Total Income: ₹${totalIncome.toLocaleString('en-IN')}
- Total Expenses: ₹${totalExpenses.toLocaleString('en-IN')}
- Net Savings: ₹${netSavings.toLocaleString('en-IN')} (Savings Rate: ${savingsRate.toFixed(1)}%)
- Monthly Budget Envelope: ₹${budgetTotal.toLocaleString('en-IN')} | Remaining: ₹${budgetRemaining.toLocaleString('en-IN')} (${budgetUsagePercent.toFixed(1)}% used)
- Financial Health Score: ${score.total}/100
- Monthly Loan EMIs: ₹${emiTotal.toLocaleString('en-IN')}
- Active Loans:
${loanSummary}

CATEGORY ENVELOPE SPENDING:
${categoryBudgets}

RECENT LIVE TRANSACTIONS (Newest First):
${recentTxns}

USER QUESTION / REQUEST:
"${userQuestion}"

INSTRUCTIONS:
1. Provide a sharp, direct, empathetic, and highly actionable response tailored specifically to the live figures above.
2. Reference actual numbers, categories, or loans from the user's data when relevant.
3. Suggest concrete optimization tips (e.g. 50/30/20 rule, loan avalanche strategy, emergency fund targets).
4. If there is no data or zero balance/transactions, encourage them with exact practical starting steps (e.g., setting a monthly budget or logging their primary income source).
5. At the very end of your response, provide 3 short, punchy bullet points under the heading "### Key Actionables:".
`
}

/**
 * Keeps the last few chat turns so follow-up questions keep their context.
 * The seeded greeting is not part of the real conversation, so it is dropped.
 */
function recentHistory(chat) {
  if (!Array.isArray(chat)) return []
  return chat
    .filter((message) => message && message.id !== 'msg-0' && typeof message.text === 'string')
    .slice(-6)
    .map((message) => ({ role: message.role === 'user' ? 'user' : 'ai', text: message.text }))
}

/**
 * Sends a query with the user's live financial context to our server,
 * or falls back seamlessly to the smart built-in engine.
 */
export async function askGeminiFinancialAdvisor(userQuestion, financialContext, chat = []) {
  const prompt = buildFinancialPrompt(financialContext, userQuestion)
  const headers = { 'Content-Type': 'application/json', ...(await authHeaders()) }
  const history = recentHistory(chat)

  for (const model of CANDIDATE_MODELS) {
    const { signal, cancel } = createTimeoutSignal(REQUEST_TIMEOUT_MS)
    try {
      const response = await fetch(AI_ENDPOINT, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt,
          history,
          model,
          temperature: 0.65,
          maxOutputTokens: 1000,
        }),
        signal,
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        console.warn(`SPENANCE AI [${model}]:`, errorData.message || `HTTP ${response.status}`)
        if (response.status === 401 || response.status === 503) break
        continue
      }

      const data = await response.json().catch(() => ({}))
      if (data.text && data.text.trim().length > 0) {
        if (!aiStatus.available) {
          aiStatus = { ...aiStatus, available: true }
          notify()
        }
        return parseGeminiResponse(data.text)
      }
    } catch (err) {
      console.warn(`SPENANCE AI [${model}] request failed:`, err)
    } finally {
      cancel()
    }
  }

  // Seamless zero-latency fallback using live financial engine
  return generateSmartFinancialResponse(userQuestion, financialContext)
}

export { generateSmartFinancialResponse }

/**
 * Separates response text from bullet actionables
 */
function parseGeminiResponse(rawText) {
  const parts = rawText.split(/### Key Actionables:?/i)
  const mainText = parts[0].trim()
  const highlights = []

  if (parts[1]) {
    const lines = parts[1].split('\n')
    for (const line of lines) {
      const clean = line.replace(/^[-*•\d.]+\s*/, '').trim()
      if (clean) highlights.push(clean)
    }
  }

  return {
    response: mainText,
    highlights: highlights.slice(0, 3),
  }
}
