import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useI18n } from './lib/i18n'
import { NAV } from './nav'
import Dashboard from './pages/Dashboard'
const Time = lazy(() => import('./pages/Time'))
const History = lazy(() => import('./pages/History'))
const Settings = lazy(() => import('./pages/Settings'))
const ItemsPage = lazy(() => import('./pages/ItemsPage'))
const Tomorrow = lazy(() => import('./pages/Tomorrow'))
const Ohm = lazy(() => import('./pages/Ohm'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Sites = lazy(() => import('./pages/Sites'))
const Clients = lazy(() => import('./pages/Clients'))
import { useReminderEngine } from './lib/useReminders'
import { startAutoSync } from './lib/sync'
import { startHaptics, syncSystemBars } from './lib/native'
import { takeShared } from './lib/shared'
import Welcome from './components/Welcome'

/** The 4 screens used every day; everything else is under "More". */
const TABS: { path: string; label: 'tabHome' | 'tabPunch' | 'tabItems' | 'tabReports'; icon: string; match: string[] }[] = [
  { path: '/', label: 'tabHome', icon: '🏠', match: ['/'] },
  { path: '/time', label: 'tabPunch', icon: '⏱', match: ['/time'] },
  { path: '/materials', label: 'tabItems', icon: '📦', match: ['/materials', '/tools', '/tomorrow'] },
  { path: '/history', label: 'tabReports', icon: '📄', match: ['/history'] },
]
const tabClass = (on: boolean) => `flex min-h-[64px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${on ? 'text-slate-900 dark:text-volt' : 'text-slate-500'}`
const pill = (on: boolean) => `rounded-full px-4 py-0.5 text-xl ${on ? 'bg-volt/30' : ''}`
/** Materials, tools and tomorrow's list belong together: switch between them at the top. */
const LISTS = ['/materials', '/tools', '/tomorrow']

export default function App() {
  const { t, theme } = useI18n()
  useReminderEngine()
  useEffect(() => startHaptics(), [])
  const go = useNavigate()
  useEffect(() => {
    // an address shared from Google Maps opens the chantier folders
    const check = () => { if (!document.hidden) void takeShared().then(shared => { if (shared) go('/sites', { state: { shared } }) }) }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [go])
  useEffect(() => syncSystemBars(theme), [theme])
  useEffect(() => startAutoSync(), [])
  const [menu, setMenu] = useState(false)
  const loc = useLocation()
  const cur = NAV.find(n => n.path === loc.pathname) ?? NAV[0]
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  const link = (n: (typeof NAV)[number], extra = '') => (
    <NavLink key={n.path} to={n.path} end onClick={() => setMenu(false)}
      className={({ isActive }) => `flex min-h-[48px] items-center gap-3 rounded-lg px-3 text-sm font-semibold ${extra}
        ${isActive ? 'bg-volt text-slate-900' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`}>
      <span aria-hidden className="w-6 text-center text-lg">{n.icon}</span>{t[n.key]}
    </NavLink>
  )

  return (
    <div className="min-h-screen lg:flex">
      <Welcome />
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 lg:block">
        <div className="mb-4 flex items-center gap-2 px-3 py-3 text-lg font-extrabold"><span className="text-volt">⚡</span>{t.appName}</div>
        <nav className="space-y-1">{NAV.map(n => link(n))}</nav>
      </aside>
      <div className="flex min-h-screen flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
          <h1 className="text-lg font-extrabold"><span className="text-volt lg:hidden">⚡ </span>{t[cur.key]}</h1>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 p-4 pb-28 lg:pb-8">
          {LISTS.includes(cur.path) && (
            <nav aria-label={t.itemTabs} className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-slate-200 p-1 dark:bg-slate-800 lg:hidden">
              {NAV.filter(n => LISTS.includes(n.path)).map(n => (
                <NavLink key={n.path} to={n.path} replace className={({ isActive }) => `flex min-h-[44px] items-center justify-center rounded-lg px-1 text-center text-xs font-bold ${isActive ? 'bg-volt text-slate-900' : ''}`}>{t[n.key]}</NavLink>))}
            </nav>)}
          <Suspense fallback={<p className="p-4 text-sm text-slate-500">{t.loading}</p>}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/time" element={<Time />} />
            <Route path="/history" element={<History />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/materials" element={<ItemsPage kind="material" />} />
            <Route path="/tools" element={<ItemsPage kind="tool" />} />
            <Route path="/tomorrow" element={<Tomorrow />} />
            <Route path="/ohm" element={<Ohm />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/sites" element={<Sites />} />
            <Route path="/clients" element={<Clients />} />
            <Route path="*" element={<Dashboard />} />
          </Routes>
          </Suspense>
        </main>
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-900 lg:hidden">
          {TABS.map(tab => {
            const on = !menu && tab.match.includes(cur.path)
            return (
              <Link key={tab.path} to={tab.path} onClick={() => setMenu(false)} aria-current={on ? 'page' : undefined} className={tabClass(on)}>
                <span className={pill(on)} aria-hidden>{tab.icon}</span>{t[tab.label]}
              </Link>)
          })}
          <button onClick={() => setMenu(m => !m)} aria-expanded={menu} className={tabClass(menu || !TABS.some(x => x.match.includes(cur.path)))}>
            <span className={pill(menu || !TABS.some(x => x.match.includes(cur.path)))} aria-hidden>☰</span>{t.tabMore}</button>
        </nav>
      </div>
      {menu && (
        <div className="fixed inset-0 z-20 bg-black/60 lg:hidden" onClick={() => setMenu(false)}>
          <div role="dialog" aria-label={t.menu} className="absolute inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] rounded-t-2xl bg-white p-3 dark:bg-slate-900" onClick={e => e.stopPropagation()}>
            <div className="grid grid-cols-3 gap-2">{NAV.map(n => (
              <NavLink key={n.path} to={n.path} end onClick={() => setMenu(false)}
                className={({ isActive }) => `flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-xs font-semibold
                  ${isActive ? 'bg-volt text-slate-900' : 'bg-slate-100 dark:bg-slate-800'}`}>
                <span aria-hidden className="text-2xl">{n.icon}</span>{t[n.key]}</NavLink>))}</div>
          </div>
        </div>
      )}
    </div>
  )
}
