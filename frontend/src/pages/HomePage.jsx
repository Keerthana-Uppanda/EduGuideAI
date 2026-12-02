import { Link } from 'react-router-dom'
import { ArrowRight, Award, Bot, Briefcase, CalendarCheck, CheckCircle2, FileText, GraduationCap, Lock, Menu, ShieldCheck, Users, X } from 'lucide-react'
import { useState } from 'react'
import { useAuth, homeFor } from '../context/AuthContext'
import { LanguageProvider, useT } from '../i18n'
import { Logo } from '../components/AppLayout'

const FEATURES = [
  [Bot, 'AI guide with sources', 'Ask anything about courses, careers and applications. Answers cite the documents they came from, and say so plainly when no verified source is available.'],
  [GraduationCap, 'Compare programs', 'Search and filter programs by subject, fees, duration and your eligibility, then compare them side by side.'],
  [Award, 'Find scholarships', 'Track eligibility checklists, required documents, deadlines and your application status in one place.'],
  [Briefcase, 'Explore careers', 'See the skills a career needs, how ready you are today, and a clear gap to close.'],
  [CalendarCheck, 'Plan your learning', 'Turn a career goal into a roadmap, weekly tasks and deadlines you can actually follow.'],
  [FileText, 'Resume feedback', 'Upload your resume for honest feedback. We never invent experience, and your file is never stored.'],
]
const STEPS = [
  ['Tell us about you', 'Share only what you are comfortable with - stage, interests and skills. Everything is optional and editable.'],
  ['Explore with confidence', 'Browse programs, scholarships and careers. Every record shows whether it has been verified and when.'],
  ['Plan and decide', 'Save options, compare them, set goals and track tasks. Invite a parent to follow along - only if you choose to.'],
]

function Landing() {
  const { t } = useT()
  const { isAuthenticated, role } = useAuth()
  const [open, setOpen] = useState(false)
  const cta = isAuthenticated
    ? <Link to={homeFor(role)} className="btn-accent">Open my workspace <ArrowRight className="h-4 w-4" aria-hidden /></Link>
    : <Link to="/register" className="btn-accent">{t('home.cta')} <ArrowRight className="h-4 w-4" aria-hidden /></Link>

  return (
    <div className="min-h-screen bg-warm-50">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-warm-200 bg-warm-50/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" aria-label="EDUguide AI home"><Logo /></Link>
          <nav aria-label="Primary" className="hidden items-center gap-6 text-sm font-medium text-primary-700 md:flex">
            <a href="#features" className="hover:text-accent-700">Features</a>
            <a href="#how" className="hover:text-accent-700">How it works</a>
            <a href="#families" className="hover:text-accent-700">For families</a>
            <a href="#trust" className="hover:text-accent-700">Trust</a>
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {isAuthenticated ? <Link to={homeFor(role)} className="btn-primary btn-sm">Open workspace</Link> : (
              <><Link to="/login" className="btn-ghost btn-sm">{t('common.signin')}</Link><Link to="/register" className="btn-primary btn-sm">{t('common.getstarted')}</Link></>
            )}
          </div>
          <button className="rounded-lg p-2 md:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {open && (
          <div className="border-t border-warm-200 bg-white px-4 py-3 md:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-1 text-sm font-medium">
              {[['#features', 'Features'], ['#how', 'How it works'], ['#families', 'For families'], ['#trust', 'Trust']].map(([h, l]) => (
                <a key={h} href={h} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 hover:bg-primary-50">{l}</a>
              ))}
              {isAuthenticated ? <Link to={homeFor(role)} className="btn-primary mt-2">Open workspace</Link> : (
                <div className="mt-2 grid grid-cols-2 gap-2"><Link to="/login" className="btn-secondary">{t('common.signin')}</Link><Link to="/register" className="btn-primary">{t('common.getstarted')}</Link></div>
              )}
            </nav>
          </div>
        )}
      </header>

      <main id="content">
        <section className="relative overflow-hidden bg-primary-900 text-white">
          <div className="absolute inset-0 opacity-30" aria-hidden style={{ background: 'radial-gradient(60% 80% at 85% 10%, #12a69d 0%, transparent 60%)' }} />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="badge bg-white/10 text-accent-200">{t('home.badge')}</span>
              <h1 className="mt-4 text-4xl font-extrabold leading-tight sm:text-5xl">{t('home.title')}</h1>
              <p className="mt-4 max-w-xl text-lg text-primary-100">{t('home.subtitle')}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                {cta}
                <a href="#how" className="btn bg-white/10 text-white hover:bg-white/20">See how it works</a>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-primary-100">
                {['English and Hindi', 'Sources shown for every answer', 'You control what parents see'].map((x) => (
                  <li key={x} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-accent-300" aria-hidden />{x}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-white p-5 text-primary-950 shadow-pop" aria-hidden>
              <p className="text-xs font-semibold uppercase tracking-wide text-primary-400">Example conversation</p>
              <div className="mt-3 space-y-3 text-sm">
                <div className="ml-auto max-w-[85%] rounded-xl rounded-br-sm bg-primary-800 px-4 py-2.5 text-white">What documents do I usually need for a scholarship?</div>
                <div className="max-w-[92%] rounded-xl rounded-bl-sm bg-primary-50 px-4 py-3">
                  Most applications ask for marksheets, identity proof and an enrolment letter, but each scholarship differs.
                  <div className="mt-3 flex items-center gap-2 rounded-lg border border-warm-200 bg-white px-3 py-2 text-xs">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />Source [1] · Verified
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold">Everything in one calm place</h2>
          <p className="mt-2 max-w-2xl text-primary-600">Designed for students who are the first in their family to go to college - and for the parents supporting them.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([Icon, title, text]) => (
              <div key={title} className="card card-hover">
                <div className="mb-3 inline-flex rounded-lg bg-accent-100 p-2.5 text-accent-700"><Icon className="h-5 w-5" aria-hidden /></div>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-primary-600">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how" className="bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-3xl font-bold">How it works</h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="relative rounded-xl border border-warm-200 bg-warm-50 p-6">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-800 font-bold text-white">{i + 1}</span>
                  <h3 className="mt-3 text-lg font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-primary-600">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="families" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="card">
              <GraduationCap className="h-6 w-6 text-primary-700" aria-hidden />
              <h3 className="mt-3 text-xl font-semibold">For students</h3>
              <ul className="mt-3 space-y-2 text-sm text-primary-700">
                {['Understand options without jargon', 'Save and compare programs and scholarships', 'Know exactly which skills to build next', 'Keep every deadline in view'].map((x) => <li key={x} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden />{x}</li>)}
              </ul>
            </div>
            <div className="card">
              <Users className="h-6 w-6 text-primary-700" aria-hidden />
              <h3 className="mt-3 text-xl font-semibold">For parents and guardians</h3>
              <ul className="mt-3 space-y-2 text-sm text-primary-700">
                {['A simpler portal in plain language', 'See only what your child chooses to share', 'Learn how admissions and scholarships work', 'Ask the AI guide your own questions'].map((x) => <li key={x} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden />{x}</li>)}
              </ul>
            </div>
          </div>
        </section>

        <section id="trust" className="bg-primary-900 py-16 text-white">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-3xl font-bold">Built to be trusted</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {[[ShieldCheck, 'Verified or labelled', 'Every program, scholarship and source shows whether it is verified, by whom and when. Uploading a document never makes it verified.'],
                [Lock, 'Private by default', 'Your chats and resume are never shared. Parents see only the categories you tick, and you can stop sharing at any moment.'],
                [Bot, 'Honest AI', 'The assistant never invents fees, deadlines or eligibility. When it has no verified source it tells you, and points you to the official office.']].map(([Icon, t, d]) => (
                <div key={t} className="rounded-xl bg-white/5 p-6 ring-1 ring-white/10"><Icon className="h-6 w-6 text-accent-300" aria-hidden /><h3 className="mt-3 text-lg font-semibold">{t}</h3><p className="mt-1 text-sm text-primary-100">{d}</p></div>
              ))}
            </div>
            <div className="mt-10 text-center">{cta}</div>
          </div>
        </section>
      </main>

      <footer className="border-t border-warm-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-primary-600 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div><Logo /><p className="mt-2 max-w-md text-xs">AI-powered academic and career support for first-generation college students and their parents. A project of Presidency University, Bengaluru - Uppanda Keerthana, Akshitha and Jayasmita.</p></div>
          <nav aria-label="Footer" className="flex flex-wrap gap-4">
            <Link to="/login" className="hover:text-accent-700">{t('common.signin')}</Link>
            <Link to="/register" className="hover:text-accent-700">{t('common.getstarted')}</Link>
            <a href="#features" className="hover:text-accent-700">Features</a>
            <a href="#trust" className="hover:text-accent-700">Trust</a>
          </nav>
        </div>
        <p className="border-t border-warm-200 py-3 text-center text-xs text-primary-400">AI answers are guidance, not official advice. Always confirm fees, deadlines and eligibility with the institution.</p>
      </footer>
    </div>
  )
}

export default function HomePage() {
  const { user } = useAuth()
  return <LanguageProvider initial={user?.language}><Landing /></LanguageProvider>
}
