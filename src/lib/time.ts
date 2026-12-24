import type { Leg, TimeEntry } from './types'

export const pad = (n: number) => String(n).padStart(2, '0')
export const fmtDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const fmtTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
export const parseDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const toMin = (t?: string): number | undefined => {
  if (!t) return undefined
  const [h, m] = t.split(':').map(Number)
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : undefined
}
export const fmtDur = (min: number) => {
  const m = Math.max(0, Math.round(min))
  return `${Math.floor(m / 60)}h${pad(m % 60)}`
}
export const addDays = (s: string, n: number) => { const d = parseDate(s); d.setDate(d.getDate() + n); return fmtDate(d) }

/** Monday of the ISO week containing date s */
export const weekStart = (s: string) => {
  const d = parseDate(s); const wd = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - wd); return fmtDate(d)
}
export const isoWeek = (s: string) => {
  const d = parseDate(s); d.setHours(12)
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7))
  const w1 = new Date(d.getFullYear(), 0, 4)
  return 1 + Math.round(((d.getTime() - w1.getTime()) / 86400000 - 3 + ((w1.getDay() + 6) % 7)) / 7)
}

const diff = (a?: string, b?: string) => {
  const x = toMin(a), y = toMin(b)
  if (x === undefined || y === undefined) return 0
  return Math.max(0, y - x)
}

export interface StopCalc extends Leg { onSite: number; travelBefore: number }
export interface Calc {
  depot: number       // Green arrival -> Green departure (only when Green departure comes BEFORE the chantier arrival)
  travel: number      // Green departure -> first chantier arrival
  chantier: number    // time on site, all chantiers of the day added up
  between: number     // travel from one chantier straight to the next
  returnTravel: number// last chantier departure -> end of day
  outside: number     // when Green departure is AFTER the chantier (leaving the depot in the evening): everything outside the chantier
  span: number        // earliest time -> latest time (gross)
  total: number       // span - break (break deducted ONCE, nothing counted twice)
  open: boolean       // day not finished
  stops: StopCalc[]
  warnings: string[]
}

/** Every chantier of the day, in order: the entry's own chantier first, then its legs. */
export const stopsOf = (e: Pick<TimeEntry, 'chantier' | 'chantierArrival' | 'chantierDeparture' | 'legs'>): Leg[] =>
  [{ chantier: e.chantier, arrival: e.chantierArrival, departure: e.chantierDeparture }, ...(e.legs ?? [])]
export const lastStop = (e: Parameters<typeof stopsOf>[0]): Leg => { const s = stopsOf(e); return s[s.length - 1] }
export const chantierNames = (e: Parameters<typeof stopsOf>[0]) => stopsOf(e).map(x => x.chantier.trim()).filter(Boolean).join(' → ')

/**
 * Total = (latest time - earliest time) - break, whatever the order the times were entered in.
 * Normal day (Green out -> chantier(s) -> end): depot, travel, chantiers, travel between them and return are consecutive slices of the span.
 * If "Green departure" is after the chantier (you leave the depot in the evening), or the chantiers are out of order, the split
 * is not knowable, so everything outside the chantiers is shown as one "outside" figure. The break is subtracted once.
 * nowMin: if given and the entry is open, the running total is computed up to "now".
 */
export function calc(e: TimeEntry, nowMin?: number): Calc {
  const gA = toMin(e.greenArrival), gD = toMin(e.greenDeparture), eod = toMin(e.endOfDay)
  const st = stopsOf(e)
  const cA = toMin(st[0].arrival)
  const all = [gA, gD, eod, ...st.flatMap(x => [toMin(x.arrival), toMin(x.departure)])].filter((x): x is number => x !== undefined)
  const start = all.length ? Math.min(...all) : undefined
  let end = all.length ? Math.max(...all) : undefined
  const open = !e.endOfDay
  if (open && nowMin !== undefined && start !== undefined) end = Math.max(nowMin, end ?? 0)
  const span = start !== undefined && end !== undefined ? Math.max(0, end - start) : 0
  const total = Math.max(0, span - (e.breakMin || 0))
  const chain = st.every((x, i) => i === 0 || (toMin(st[i - 1].departure) ?? 0) <= (toMin(x.arrival) ?? 1e9)) // legs follow each other in time
  const sequential = !(gD !== undefined && cA !== undefined && gD > cA) && chain
  const stops: StopCalc[] = st.map((x, i) => ({ ...x, onSite: diff(x.arrival, x.departure), travelBefore: i ? diff(st[i - 1].departure, x.arrival) : 0 }))
  const chantier = stops.reduce((s, x) => s + x.onSite, 0)
  const between = stops.reduce((s, x) => s + x.travelBefore, 0)
  const last = st[st.length - 1]
  const warnings: string[] = []
  if (sequential && e.greenArrival && e.chantierArrival && !e.greenDeparture) warnings.push('missingGreenDeparture')
  if (e.endOfDay && st.some(x => x.arrival && !x.departure)) warnings.push('missingChantierDeparture')
  return {
    depot: sequential ? (e.greenDeparture ? diff(e.greenArrival, e.greenDeparture) : diff(e.greenArrival, e.chantierArrival)) : 0,
    travel: sequential ? diff(e.greenDeparture, e.chantierArrival) : 0,
    chantier, between: sequential ? between : 0,
    returnTravel: sequential ? diff(last.departure, e.endOfDay) : 0,
    outside: sequential ? 0 : Math.max(0, span - chantier),
    span, total, open, stops, warnings,
  }
}

/**
 * How the day's total is shared between its chantiers (for "hours per chantier").
 * Each chantier gets its time on site + the travel that led to it (the first also gets depot time, the last the way back);
 * the shares are scaled so they add up exactly to the day's total (break included). One chantier = the whole day, as before.
 */
export function chantierShares(c: Calc): { chantier: string; min: number }[] {
  const st = c.stops
  if (st.length <= 1) return [{ chantier: st[0]?.chantier.trim() || '—', min: c.total }]
  const w = st.map((x, i) => x.onSite + (i === 0 ? c.depot + c.travel : x.travelBefore) + (i === st.length - 1 ? c.returnTravel : 0))
  let sum = w.reduce((a, b) => a + b, 0)
  const weights = sum > 0 ? w : st.map(x => x.onSite)
  sum = weights.reduce((a, b) => a + b, 0)
  const ws = sum > 0 ? weights : st.map(() => 1)
  const tot = ws.reduce((a, b) => a + b, 0)
  let used = 0
  return st.map((x, i) => { const m = i === st.length - 1 ? c.total - used : Math.floor(c.total * ws[i] / tot); used += m; return { chantier: x.chantier.trim() || '—', min: m } })
}

/** Validate times. A departure can never be before its own arrival; other orders are allowed (e.g. leaving the depot in the evening). */
export function validate(e: Pick<TimeEntry, 'greenArrival' | 'greenDeparture' | 'chantierArrival' | 'chantierDeparture' | 'endOfDay' | 'breakMin' | 'chantier' | 'legs'>): string | null {
  const [gA, gD, eod] = [e.greenArrival, e.greenDeparture, e.endOfDay].map(toMin)
  const st = stopsOf(e)
  const all = [gA, gD, eod, ...st.flatMap(x => [toMin(x.arrival), toMin(x.departure)])].filter((x): x is number => x !== undefined)
  if (all.length === 0) return 'errNoTimes'
  const bad = (a?: string, d?: string) => toMin(a) !== undefined && toMin(d) !== undefined && toMin(d)! < toMin(a)!
  if (bad(e.greenArrival, e.greenDeparture) || st.some(x => bad(x.arrival, x.departure))) return 'errOrder'
  if (e.breakMin < 0) return 'errBreak'
  if (all.length >= 2 && e.breakMin > Math.max(...all) - Math.min(...all)) return 'errBreak'
  return null
}

export const entryTotal = (e: TimeEntry, nowMin?: number) => calc(e, nowMin).total
export const sumTotals = (list: TimeEntry[], nowMin?: number) => list.reduce((s, e) => s + entryTotal(e, nowMin), 0)

export type Phase = 'idle' | 'atGreen' | 'travelling' | 'atChantier' | 'returning' | 'done'
export function phaseOf(e?: TimeEntry): Phase {
  if (!e) return 'idle'
  if (e.endOfDay) return 'done'
  const l = lastStop(e)
  if (l.departure) return 'returning'
  if (l.arrival) return 'atChantier'
  if (e.greenDeparture) return 'travelling'
  if (e.greenArrival) return 'atGreen'
  return 'idle'
}
