import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BookOpen, Bot, Briefcase, CalendarCheck, FileText, GraduationCap, HeartHandshake, LayoutDashboard, LogOut,
  Menu, ShieldCheck, Sparkles, Star, Users, UserCircle, X, Activity, Library, Award,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n'
import { cx } from './ui'

const NAV = {
  student: [
    ['/dashboard', 'nav.dashboard', LayoutDashboard], ['/assistant', 'nav.assistant', Bot],
    ['/programs', 'nav.programs', GraduationCap], ['/scholarships', 'nav.scholarships', Award],
    ['/careers', 'nav.careers', Briefcase], ['/resources', 'nav.resources', Library],
    ['/planner', 'nav.planner', CalendarCheck], ['/resume', 'nav.resume', FileText],
    ['/saved', 'nav.saved', Star], ['/sharing', 'nav.sharing', HeartHandshake],
    ['/sources', 'nav.sources', BookOpen], ['/profile', 'nav.profile', UserCircle],
  ],
  parent: [
    ['/parent', 'nav.parent', Users], ['/assistant', 'nav.assistant', Bot],
    ['/scholarships', 'nav.scholarships', Award], ['/programs', 'nav.programs', GraduationCap],
    ['/resources', 'nav.resources', Library], ['/profile', 'nav.profile', UserCircle],
  ],
  admin: [
    ['/admin', 'nav.admin', ShieldCheck], ['/sources', 'nav.sources', BookOpen],
    ['/programs', 'nav.programs', GraduationCap], ['/scholarships', 'nav.scholarships', Award],
    ['/careers', 'nav.careers', Briefcase], ['/resources', 'nav.resources', Library],
    ['/status', 'nav.status', Activity], ['/profile', 'nav.profile', UserCircle],
  ],
}
const MOBILE_PRIMARY = { student: ['/dashboard', '/assistant', '/planner', '/saved'], parent: ['/parent', '/assistant', '/scholarships', '/resources'], admin: ['/admin', '/sources', '/programs', '/status'] }

export function Logo({ className }) {
  return (
    <span className={cx('flex items-center gap-2', className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-800 text-white"><Sparkles className="h-5 w-5 text-accent-300" aria-hidden /></span>
      <span className="text-lg font-bold tracking-tight text-primary-900">EDUguide <span className="text-accent-600">AI</span></span>
    </span>
  )
}

function LanguageSwitch() {
  const { lang, setLang, t } = useT()
  return (
    <label className="flex items-center gap-2 text-xs text-primary-600">
      <span className="sr-only">{t('common.language')}</span>
      <select value={lang} onChange={(e) => setLang(e.target.value)} className="rounded-lg border border-primary-200 bg-white px-2 py-1.5 text-xs min-h-[36px]" aria-label={t('common.language')}>
        <option value="en">English</option>
        <option value="hi">हिन्दी</option>
      </select>
    </label>
  )
}

export default function AppLayout() {
  const { user, role, logout } = useAuth()
  const { t } = useT()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [loc.pathname])
  const items = NAV[role] || NAV.student
  const primary = items.filter(([to]) => (MOBILE_PRIMARY[role] || []).includes(to))

  const link = ({ isActive }) => cx('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors min-h-[44px]',
    isActive ? 'bg-primary-800 text-white' : 'text-primary-700 hover:bg-primary-50')

  const sidebar = (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
      {items.map(([to, key, Icon]) => <NavLink key={to} to={to} className={link}><Icon className="h-4 w-4 shrink-0" aria-hidden />{t(key)}</NavLink>)}
    </nav>
  )

  return (
    <div className="min-h-screen lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Skip to content</a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-warm-200 bg-white lg:flex">
        <div className="px-5 py-5"><NavLink to="/" aria-label="EDUguide AI home"><Logo /></NavLink></div>
        {sidebar}
        <div className="border-t border-warm-200 p-4">
          <p className="truncate text-sm font-semibold">{user?.first_name || user?.username}</p>
          <p className="mb-3 text-xs capitalize text-primary-500">{role}</p>
          <div className="flex items-center justify-between gap-2">
            <LanguageSwitch />
            <button onClick={logout} className="btn-ghost btn-sm"><LogOut className="h-4 w-4" aria-hidden />{t('common.signout')}</button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-warm-200 bg-white/95 px-4 py-2 backdrop-blur lg:hidden">
        <Logo />
        <button onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="rounded-lg p-2 hover:bg-primary-50"><Menu className="h-6 w-6" /></button>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-primary-950/50" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute right-0 top-0 flex h-full w-72 max-w-[85%] flex-col bg-white shadow-pop">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm font-semibold">{user?.first_name || user?.username}</span>
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-lg p-2 hover:bg-primary-50"><X className="h-5 w-5" /></button>
            </div>
            {sidebar}
            <div className="flex items-center justify-between gap-2 border-t border-warm-200 p-4">
              <LanguageSwitch />
              <button onClick={logout} className="btn-ghost btn-sm"><LogOut className="h-4 w-4" aria-hidden />{t('common.signout')}</button>
            </div>
          </div>
        </div>
      )}

      <main id="main" className="min-w-0 flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
        <div className="mx-auto max-w-6xl"><Outlet /></div>
      </main>

      {/* Mobile bottom navigation */}
      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-warm-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {primary.map(([to, key, Icon]) => (
          <NavLink key={to} to={to} className={({ isActive }) => cx('flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium', isActive ? 'text-accent-700' : 'text-primary-500')}>
            <Icon className="h-5 w-5" aria-hidden />{t(key)}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
