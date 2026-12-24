import { useI18n } from '../lib/i18n'
import { calc, chantierNames, fmtDate, fmtDur } from '../lib/time'
import { deleteEntry } from '../lib/db'
import { nowMin, useNow } from '../lib/hooks'
import type { TimeEntry } from '../lib/types'

export default function EntryCard({ e, onEdit }: { e: TimeEntry; onEdit: (e: TimeEntry) => void }) {
  const { t } = useI18n()
  const now = useNow()
  const c = calc(e, e.date === fmtDate(now) ? nowMin(now) : undefined)
  const Row = ({ l, v }: { l: string; v: number }) => (
    <div className="flex justify-between border-b border-slate-100 py-1 text-sm dark:border-slate-800"><span className="text-slate-500">{l}</span><span className="tabular-nums">{fmtDur(v)}</span></div>
  )
  const multi = c.stops.length > 1
  const times = [e.greenArrival, e.greenDeparture, ...(multi ? [] : [e.chantierArrival, e.chantierDeparture]), e.endOfDay].map(x => x ?? '–').join('  →  ')
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="break-words font-bold">{chantierNames(e) || '—'}</div>
          <div className="text-xs tabular-nums text-slate-500">{times}</div>
        </div>
        <div className="text-right">
          <div className="text-xl font-extrabold tabular-nums text-volt-dark dark:text-volt">{fmtDur(c.total)}</div>
          {c.open && <div className="text-[10px] uppercase text-emerald-500">{t.running}</div>}
        </div>
      </div>
      {multi && (
        <div className="mt-2 space-y-1.5">
          {c.stops.map((s, i) => (
            <div key={i} className="rounded-lg bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800">
              <div className="flex justify-between gap-2"><span className="min-w-0 break-words font-semibold">{i + 1}. {s.chantier || '—'}</span><span className="tabular-nums">{fmtDur(s.onSite)}</span></div>
              <div className="text-xs tabular-nums text-slate-500">{s.arrival ?? '–'}  →  {s.departure ?? '–'}{i > 0 && s.travelBefore > 0 ? `   ·   ${t.travelBetween}: ${fmtDur(s.travelBefore)}` : ''}</div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-2">
        <Row l={t.depot} v={c.depot} /><Row l={t.travel} v={c.travel} /><Row l={t.atChantier} v={c.chantier} />{c.between > 0 && <Row l={t.travelBetween} v={c.between} />}
        <Row l={t.returnTravel} v={c.returnTravel} />{c.outside > 0 && <Row l={t.outside} v={c.outside} />}<Row l={t.breakMin} v={e.breakMin} />
      </div>
      {c.warnings.map(w => <p key={w} className="mt-2 text-xs text-amber-600 dark:text-amber-400">⚠ {t[w as 'missingGreenDeparture']}</p>)}
      {e.notes && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{e.notes}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="btn-ghost" onClick={() => onEdit(e)}>{t.edit}</button>
        <button className="btn-danger" onClick={() => { if (confirm(t.confirmDelete)) deleteEntry(e.id) }}>{t.delete}</button>
      </div>
    </div>
  )
}
