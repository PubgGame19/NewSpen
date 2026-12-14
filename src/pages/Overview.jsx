import { useEffect } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  ArrowRight,
  Landmark,
  LayoutDashboard,
  LineChart,
  PieChart,
  Receipt,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import Logo from '../components/ui/Logo'
import { useApp } from '../context/AppContext'

const FEATURES = [
  {
    icon: LayoutDashboard,
    title: 'One dashboard',
    body: 'See your balance, savings rate, spending and financial score in one place.',
  },
  {
    icon: Receipt,
    title: 'Expenses',
    body: 'Log each payment in a few seconds and sort it into a category.',
  },
  {
    icon: PieChart,
    title: 'Budgets',
    body: 'Set an envelope per category and watch how much of it you have used.',
  },
  {
    icon: Landmark,
    title: 'Loans',
    body: 'Keep every EMI, rate and due date in view, so no payment is missed.',
  },
  {
    icon: LineChart,
    title: 'Insights',
    body: 'See where the money goes each month and which costs grow.',
  },
  {
    icon: Sparkles,
    title: 'AI consultant',
    body: 'Ask questions about your own numbers and get a clear answer.',
  },
]

const STEPS = [
  {
    title: 'Create your account',
    body: 'Sign up with your email or with Google. It takes one minute.',
  },
  {
    title: 'Add income and expenses',
    body: 'Enter your income and the money you spend. Add loans if you have them.',
  },
  {
    title: 'Read your report',
    body: 'The app shows your savings, budget use and score, and the AI explains it.',
  },
]

export default function Overview() {
  const { session } = useApp()

  useEffect(() => {
    document.title = 'SPENANCE · Personal finance, made clear'
  }, [])

  // A signed-in visitor goes straight back to the app.
  if (session) return <Navigate to="/" replace />

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      {/* soft brand glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[38rem] w-[38rem] -translate-x-1/2 rounded-full bg-emerald-500/20 blur-[110px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[26rem] w-[26rem] rounded-full bg-teal-500/10 blur-[100px]" />

      {/* top bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <Logo tone="on-dark" className="h-9 w-9" />
          <span className="text-lg font-black tracking-[0.16em] text-white">
            SPENANCE
          </span>
        </div>
        <Link
          to="/login"
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:border-emerald-500/40 hover:bg-white/10"
        >
          Sign in
        </Link>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-16 sm:px-8">
        {/* hero */}
        <section className="mx-auto max-w-3xl pt-10 text-center sm:pt-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck size={13} /> Your data stays in your account
          </span>
          <h1 className="mt-5 text-3xl font-black leading-tight tracking-tight sm:text-5xl">
            Know exactly where your money goes.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            SPENANCE tracks your expenses, budgets, loans and savings in one
            place. It shows a clear report each month, and an AI consultant
            answers your questions about your own numbers.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:from-emerald-500 hover:to-teal-500 sm:w-auto"
            >
              Create a free account
              <ArrowRight size={16} />
            </Link>
            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center rounded-xl border border-white/15 bg-white/5 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/10 sm:w-auto"
            >
              I already have an account
            </Link>
          </div>
        </section>

        {/* features */}
        <section className="mt-16 sm:mt-24">
          <h2 className="text-center text-xl font-bold tracking-tight sm:text-2xl">
            What is inside
          </h2>
          <p className="mt-2 text-center text-sm text-slate-400">
            Six tools that work on the same set of numbers.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-md transition hover:border-emerald-500/30 hover:bg-white/[0.07]"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <Icon size={18} />
                </span>
                <h3 className="mt-3.5 text-sm font-bold text-white">{title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">
                  {body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* steps */}
        <section className="mt-16 sm:mt-24">
          <h2 className="text-center text-xl font-bold tracking-tight sm:text-2xl">
            How it works
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <div
                key={step.title}
                className="rounded-2xl border border-white/10 bg-white/[0.04] p-5"
              >
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-xs font-bold text-emerald-300">
                  {index + 1}
                </span>
                <h3 className="mt-3 text-sm font-bold text-white">{step.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* closing call to action */}
        <section className="mt-16 rounded-3xl border border-white/10 bg-slate-900/60 p-8 text-center backdrop-blur-xl sm:mt-24 sm:p-12">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            Start with your first expense today.
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
            No card is needed. Your account keeps your data in sync on every
            device you sign in to.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:from-emerald-500 hover:to-teal-500"
          >
            Sign in or sign up
            <ArrowRight size={16} />
          </Link>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/10 py-6 text-center text-[11px] font-medium text-slate-500">
        SPENANCE · Personal finance, made clear
      </footer>
    </div>
  )
}
