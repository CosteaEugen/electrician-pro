import { Link } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
import ActionPanel from '../components/ActionPanel'
import { useEntries, useNow, nowMin } from '../lib/hooks'
import { fmtDate, fmtDur, phaseOf, sumTotals } from '../lib/time'
import { NAV } from '../nav'

export default function Dashboard() {
  const { t } = useI18n()
  const now = useNow()
  const today = fmtDate(now)
  const entries = useEntries(today, today) ?? []
  const open = [...entries].reverse().find(e => !e.endOfDay)
  const current = open ?? entries[entries.length - 1]
  const phase = phaseOf(open ?? (entries.length ? entries[entries.length - 1] : undefined))
  const total = sumTotals(entries, nowMin(now))
  const dateStr = now.toLocaleDateString(t.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="text-sm capitalize text-slate-500">{dateStr}</div>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <div><div className="h-sec">{t.status}</div><div className="font-bold">{t[`ph_${phase}` as 'ph_idle']}</div></div>
          <div><div className="h-sec">{t.chantierToday}</div><div className="truncate font-bold">{current?.chantier || t.noChantier}</div></div>
          <div className="col-span-2">
            <div className="h-sec">{t.hoursToday}</div>
            <div className="text-3xl font-extrabold tabular-nums text-volt-dark dark:text-volt">{fmtDur(total)}{open && <span className="ml-2 text-xs font-semibold uppercase text-emerald-500">{t.running}</span>}</div>
          </div>
        </div>
      </div>
      <ActionPanel />
      <div className="grid gap-3 sm:grid-cols-3">
        {([['dashMaterials', 'stage3'], ['dashTasks', 'stage3'], ['dashNotif', 'stage4']] as const).map(([h, s]) => (
          <div key={h} className="card"><div className="h-sec">{t[h]}</div><p className="text-sm text-slate-500">{t[s]}</p></div>
        ))}
      </div>
      <div>
        <div className="h-sec">{t.quickAccess}</div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {NAV.filter(n => n.path !== '/').map(n => (
            <Link key={n.path} to={n.path} className="card flex min-h-[72px] items-center gap-3 font-semibold hover:border-volt">
              <span className="text-2xl" aria-hidden>{n.icon}</span><span className="text-sm">{t[n.key]}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
