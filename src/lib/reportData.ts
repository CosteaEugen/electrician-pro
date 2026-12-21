import { calc, fmtDur, isoWeek, weekStart } from './time'
import type { Dict } from './i18n'
import type { Item, Prep, TimeEntry } from './types'

export type Cell = string | number
export interface Table { head: string[]; rows: Cell[][]; foot?: Cell[] }

export function hoursTable(list: TimeEntry[], t: Dict): Table {
  const rows = list.map(e => { const c = calc(e); return [e.date, e.chantier, e.greenArrival ?? '', e.greenDeparture ?? '', e.chantierArrival ?? '', e.chantierDeparture ?? '', e.endOfDay ?? '',
    e.breakMin, fmtDur(c.depot), fmtDur(c.travel), fmtDur(c.chantier), fmtDur(c.returnTravel), c.outside ? fmtDur(c.outside) : '', fmtDur(c.total)] })
  const total = list.reduce((s, e) => s + calc(e).total, 0)
  return { head: [t.date, t.chantier, t.greenArrival, t.greenDeparture, t.chantierArrival, t.chantierDeparture, t.endOfDay, t.breakMin, t.depot, t.travel, t.atChantier, t.returnTravel, t.outside, t.total],
    rows, foot: ['', '', '', '', '', '', '', '', '', '', '', '', t.total, fmtDur(total)] }
}
export function chantierTable(list: TimeEntry[], t: Dict): Table {
  const m = new Map<string, { min: number; days: Set<string> }>()
  for (const e of list) { const k = e.chantier.trim() || '—'; const v = m.get(k) ?? { min: 0, days: new Set() }; v.min += calc(e).total; v.days.add(e.date); m.set(k, v) }
  return { head: [t.chantier, t.days, t.hours], rows: [...m].sort((a, b) => b[1].min - a[1].min).map(([k, v]) => [k, v.days.size, fmtDur(v.min)]) }
}
export function weekTable(list: TimeEntry[], t: Dict): Table {
  const m = new Map<string, number>()
  for (const e of list) { const k = weekStart(e.date); m.set(k, (m.get(k) ?? 0) + calc(e).total) }
  return { head: [t.week, t.date, t.hours], rows: [...m].sort().map(([k, v]) => [isoWeek(k), k, fmtDur(v)]) }
}
export function itemsTable(items: Item[], preps: Prep[], t: Dict): Table {
  const kind = (k: string) => (k === 'material' ? t.materials : k === 'tool' ? t.tools : t.documents)
  const ch = new Map(preps.map(p => [p.forDate, p.chantier]))
  const rows = [...items].sort((a, b) => a.forDate.localeCompare(b.forDate) || a.kind.localeCompare(b.kind) || a.createdAt - b.createdAt)
    .map(i => [i.forDate, ch.get(i.forDate) ?? '', kind(i.kind), i.name, i.qty ? t.qtyText(i.qty, i.unit!) : '', i.prepared ? t.yes : t.no])
  return { head: [t.date, t.chantier, t.colKind, t.itemName, t.colQty, t.colPrepared], rows }
}
export function prepTable(items: Item[], preps: Prep[], t: Dict): Table {
  const dates = [...new Set([...items.map(i => i.forDate), ...preps.map(p => p.forDate)])].sort()
  const rows = dates.map(d => {
    const by = (k: string) => { const l = items.filter(i => i.forDate === d && i.kind === k); return `${l.filter(i => i.prepared).length}/${l.length}` }
    const all = items.filter(i => i.forDate === d); const pct = all.length ? Math.round((all.filter(i => i.prepared).length / all.length) * 100) : 0
    return [d, preps.find(p => p.forDate === d)?.chantier ?? '', by('material'), by('tool'), by('doc'), `${pct}%`]
  })
  return { head: [t.date, t.chantier, t.materials, t.tools, t.documents, t.progress], rows }
}
export const toCsv = (tb: Table) => '\ufeff' + [tb.head, ...tb.rows, ...(tb.foot ? [tb.foot] : [])].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n')
