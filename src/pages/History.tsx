import { useState } from 'react'
import { useI18n } from '../lib/i18n'
import { useEntries, useNow, nowMin } from '../lib/hooks'
import { addDays, fmtDate, fmtDur, isoWeek, pad, parseDate, weekStart, calc } from '../lib/time'
import { downloadFile, entriesToCsv } from '../lib/csv'

export default function History() {
  const { t } = useI18n()
  const now = useNow(); const today = fmtDate(now); const nm = nowMin(now)
  const [month, setMonth] = useState(today.slice(0, 7))
  const [y, m] = month.split('-').map(Number)
  const first = `${month}-01`, last = fmtDate(new Date(y, m, 0))
  const list = useEntries(first, last) ?? []
  const tot = (e: (typeof list)[number]) => calc(e, e.date === today ? nm : undefined).total

  const days = new Map<string, number>(), weeks = new Map<string, number>(), chans = new Map<string, { min: number; days: Set<string> }>()
  for (const e of list) {
    const v = tot(e)
    days.set(e.date, (days.get(e.date) ?? 0) + v)
    const ws = weekStart(e.date); weeks.set(ws, (weeks.get(ws) ?? 0) + v)
    const k = e.chantier.trim() || '—'; const c = chans.get(k) ?? { min: 0, days: new Set<string>() }
    c.min += v; c.days.add(e.date); chans.set(k, c)
  }
  const total = [...days.values()].reduce((a, b) => a + b, 0)
  const shift = (n: number) => { const d = new Date(y, m - 1 + n, 1); setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`) }
  const label = new Date(y, m - 1, 1).toLocaleDateString(t.locale, { month: 'long', year: 'numeric' })
  const Row = ({ a, b, c }: { a: string; b: string; c?: string }) => (
    <div className="flex items-center justify-between gap-2 border-b border-slate-100 py-2 text-sm dark:border-slate-800">
      <span className="min-w-0 truncate">{a}</span><span className="text-xs text-slate-500">{c}</span><span className="font-semibold tabular-nums">{b}</span>
    </div>
  )
  return (
    <div className="space-y-4">
      <div className="card flex items-center justify-between">
        <button className="btn-ghost w-12 px-0" aria-label={t.prevMonth} onClick={() => shift(-1)}>‹</button>
        <div className="text-center"><div className="font-bold capitalize">{label}</div>
          <div className="text-2xl font-extrabold tabular-nums text-volt-dark dark:text-volt">{fmtDur(total)}</div>
          <div className="text-xs text-slate-500">{t.daysWorked}: {days.size}</div></div>
        <button className="btn-ghost w-12 px-0" aria-label={t.nextMonth} onClick={() => shift(1)}>›</button>
      </div>
      {list.length === 0 ? <p className="text-sm text-slate-500">{t.empty}</p> : (<>
        <div className="card"><div className="h-sec">{t.byWeek}</div>
          {[...weeks].sort().map(([ws, v]) => <Row key={ws} a={`${t.week} ${isoWeek(ws)}`} c={`${ws.slice(5)} → ${addDays(ws, 6).slice(5)}`} b={fmtDur(v)} />)}</div>
        <div className="card"><div className="h-sec">{t.byChantier}</div>
          {[...chans].sort((a, b) => b[1].min - a[1].min).map(([k, v]) => <Row key={k} a={k} c={`${v.days.size} ${t.days}`} b={fmtDur(v.min)} />)}</div>
        <div className="card"><div className="h-sec">{t.byDay}</div>
          {[...days].sort().map(([d, v]) => <Row key={d} a={parseDate(d).toLocaleDateString(t.locale, { weekday: 'short', day: 'numeric', month: 'short' })} b={fmtDur(v)} />)}</div>
        <button className="btn-ghost w-full" onClick={() => downloadFile(`istoric-${month}.csv`, entriesToCsv(list))}>{t.exportCsv}</button>
        <p className="text-xs text-slate-500">{t.exportNote} {t.historyStage}</p>
      </>)}
    </div>
  )
}
