<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/lockup-on-dark.png" />
  <img alt="SPENANCE — Smart Finance | Better Future" src="public/brand/lockup-on-light.png" width="520" />
</picture>

# SPENANCE

**Personal Finance & Loan Management System** — real-time expense tracking, category budgeting, loan & EMI management, CSV bank statement import, automated recurring schedules, financial health scoring, and AI financial consultation.

---

## Quick start

```bash
npm install
cp .env.example .env   # fill in your Firebase (and optional Gemini) keys
npm run dev            # http://localhost:5179
```

Production build:

```bash
npm run build          # outputs dist/
npm run preview        # serves the built app
```

---

## Environment variables

Copy `.env.example` to `.env` (and configure the same variables in your hosting provider, e.g. Vercel):

| Variable | Purpose |
| -------- | ------- |
| `VITE_FIREBASE_API_KEY` | Firebase Web SDK API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Cloud Firestore project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase App ID |
| `GEMINI_API_KEY` | **Server only.** Google Gemini key used by the `/api/gemini` function. Never sent to the browser. |
| `FIREBASE_WEB_API_KEY` | Optional. Public Firebase web key used to verify signed-in users on `/api/gemini` (defaults to `VITE_FIREBASE_API_KEY`). |

> **Secrets:** only `VITE_*` values reach the browser. Keep `GEMINI_API_KEY` server-side: the app calls the `/api/gemini` function (`api/gemini.js`), which holds the key. The function allows 20 requests per 10 minutes per address. It also checks the Firebase ID token when the caller sends one.

> **Firebase setup:** Deploy `firestore.rules` to your Firebase project (`spenance-8bf44` in `.firebaserc`) and add your production hostname under **Firebase Console → Authentication → Settings → Authorized domains** for Google Sign-In.

---

## Core capabilities

- **Authentication & Cloud Sync** — Firebase Email/Password and Google Sign-In with real-time per-user Firestore synchronization (`users/{uid}` and subcollections `transactions`, `loans`, `recurring`), plus offline `localStorage` fallback.
- **Dashboard** — Live total balance, monthly income, expenses, net savings, 6-month cash flow chart, expense breakdown, upcoming loan EMIs, and dynamic Financial Health Score across Savings Discipline, Budget Control, and Debt Management.
- **Expenses & Bank Statement Import** — Full transaction search, category and payment-mode filters, inline category editing, Spend/Income toggling, and an RFC 4180 CSV/TSV parser supporting HDFC, SBI, ICICI, Axis, Paytm, PhonePe, and Google Pay statements.
- **Automated Recurring Schedules** — Monthly/scheduled rules for salary, rent, subscriptions, and bills that automatically post transactions when due.
- **Monthly Budgets** — Per-category spending envelopes with pacing status (`On track`, `Watch`, `Almost at your limit`, `Over budget`), real month-over-month deltas, and live smart adjustment insights.
- **Loans & EMI Calculator** — Active loan tracking, instalment repayment recording, interactive EMI/interest/tenure calculator with amortisation balance curve, and CSV repayment schedule exports.
- **Financial Insights & SPENANCE AI** — Multi-chart analytics, live portfolio insights, and an AI Financial Consultant powered by Google Gemini with a built-in English/Hinglish fallback engine.
- **Theming & Accessibility** — Persistent light/dark theme synced with favicon and browser chrome (`src/utils/brandIcons.js`), collapsible desktop sidebar, and mobile bottom navigation.

---

## Tech stack

| Layer       | Choice                                                 |
| ----------- | ------------------------------------------------------ |
| UI          | React 18 (JavaScript)                                  |
| Styling     | Tailwind CSS v4                                        |
| Routing     | React Router v6                                        |
| Charts      | Recharts                                               |
| Icons       | Lucide React                                           |
| Backend     | Firebase Authentication & Cloud Firestore              |
| AI          | Google Gemini API + built-in portfolio advisor engine  |
| Hosting     | Vercel SPA (`vercel.json`) / Firebase                  |

---

## Project structure

```text
src/
  App.jsx                     Routes + Auth guard (RequireAuth)
  config/
    firebase.js               Firebase initialization and configuration check
    nav.js                    Sidebar, header, and mobile navigation config
  context/
    AppContext.jsx            Global state, Firestore realtime sync, derived metrics, toasts
  data/
    mockData.js               Category metadata, payment methods, loan types, advisor KB
  services/
    firebaseService.js        Auth & Cloud Firestore CRUD + batch operations
    geminiService.js          Gemini API integration with timeout & smart fallback
    recurringService.js       Recurring schedule evaluation & Firestore sync
    smartAdvisor.js           Live portfolio financial advisor engine
    statementParser.js        Bank statement CSV/TSV auto-mapping & categorization
  utils/
    auth.js                   Session persistence & credential validation
    brandIcons.js             Favicon & theme-color sync
    finance.js                EMI math, budget status, financial health score
    format.js                 INR currency, date, and percentage formatting
  components/
    layout/                   Layout, Sidebar, Header, MobileNav
    ui/                       Button, Badge, Card, Modal, ProgressBar, ScoreRing, Switch, Toaster, EmptyState, ErrorBoundary
    charts/                   ChartCard, ChartTooltip, Sparkline, chartTheme
    AddExpenseModal, AddLoanModal, EditBudgetModal, ImportStatementModal,
    LoanDetailsModal, RecurringManagerModal, AIChat, BudgetCard, LoanCard,
    InsightCard, StatCard, CategoryIcon, TransactionList, TransactionRow,
    NotificationDropdown, ProfileDropdown
  pages/
    Login, Dashboard, Expenses, Budget, Loans, Insights, AIConsultant, Settings, NotFound
```
