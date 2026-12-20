import type { TimeEntry } from './types'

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

export interface Calc {
  depot: number       // Green arrival -> Green departure
  travel: number      // Green departure -> Chantier arrival
  chantier: number    // Chantier arrival -> Chantier departure
  returnTravel: number// Chantier departure -> end of day
  span: number        // first start -> end of day (gross)
  total: number       // span - break (break deducted ONCE, travel never added twice)
  open: boolean       // day not finished
  warnings: string[]
}

/**
 * Total = (end - start) - break. The segments (depot, travel, chantier, return)
 * are consecutive, non-overlapping slices of the same span, so nothing is counted twice,
 * and the break is subtracted only once from the total.
 * nowMin: if given and the entry is open, the running total is computed up to "now".
 */
export function calc(e: TimeEntry, nowMin?: number): Calc {
  const start = toMin(e.greenArrival) ?? toMin(e.chantierArrival)
  let end = toMin(e.endOfDay) ?? toMin(e.chantierDeparture)
  const open = !e.endOfDay
  if (open && nowMin !== undefined && start !== undefined) end = Math.max(nowMin, end ?? 0)
  const span = start !== undefined && end !== undefined ? Math.max(0, end - start) : 0
  const total = Math.max(0, span - (e.breakMin || 0))
  const warnings: string[] = []
  if (e.greenArrival && e.chantierArrival && !e.greenDeparture) warnings.push('missingGreenDeparture')
  if (e.chantierArrival && !e.chantierDeparture && e.endOfDay) warnings.push('missingChantierDeparture')
  return {
    depot: diff(e.greenArrival, e.greenDeparture),
    travel: diff(e.greenDeparture, e.chantierArrival),
    chantier: diff(e.chantierArrival, e.chantierDeparture),
    returnTravel: diff(e.chantierDeparture, e.endOfDay),
    span, total, open, warnings,
  }
}

/** Validate chronological order of the filled times. Returns error key or null. */
export function validate(e: Pick<TimeEntry, 'greenArrival' | 'greenDeparture' | 'chantierArrival' | 'chantierDeparture' | 'endOfDay' | 'breakMin' | 'chantier'>): string | null {
  const seq = [e.greenArrival, e.greenDeparture, e.chantierArrival, e.chantierDeparture, e.endOfDay]
    .map(toMin).filter((x): x is number => x !== undefined)
  for (let i = 1; i < seq.length; i++) if (seq[i] < seq[i - 1]) return 'errOrder'
  if (seq.length === 0) return 'errNoTimes'
  if (e.breakMin < 0) return 'errBreak'
  if (seq.length >= 2 && e.breakMin > seq[seq.length - 1] - seq[0]) return 'errBreak'
  return null
}

export const entryTotal = (e: TimeEntry, nowMin?: number) => calc(e, nowMin).total
export const sumTotals = (list: TimeEntry[], nowMin?: number) => list.reduce((s, e) => s + entryTotal(e, nowMin), 0)

export type Phase = 'idle' | 'atGreen' | 'travelling' | 'atChantier' | 'returning' | 'done'
export function phaseOf(e?: TimeEntry): Phase {
  if (!e) return 'idle'
  if (e.endOfDay) return 'done'
  if (e.chantierDeparture) return 'returning'
  if (e.chantierArrival) return 'atChantier'
  if (e.greenDeparture) return 'travelling'
  if (e.greenArrival) return 'atGreen'
  return 'idle'
}
