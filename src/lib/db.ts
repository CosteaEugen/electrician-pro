import Dexie, { type Table } from 'dexie'
import type { TimeEntry, Item, Prep, SavedList } from './types'
import { fmtDate, fmtTime, phaseOf, type Phase } from './time'

class AppDB extends Dexie {
  entries!: Table<TimeEntry, string>
  items!: Table<Item, string>
  preps!: Table<Prep, string>
  lists!: Table<SavedList, string>
  constructor() {
    super('electrician-pro')
    this.version(1).stores({ entries: 'id, date, updatedAt' })
    this.version(2).stores({
      entries: 'id, date, updatedAt',
      items: 'id, kind, forDate, updatedAt',
      preps: 'forDate, updatedAt',
      lists: 'id, kind, updatedAt',
    })
    this.version(3).stores({
      entries: 'id, date, updatedAt',
      items: 'id, kind, forDate, updatedAt',
      preps: 'forDate, updatedAt',
      lists: 'id, kind, updatedAt',
      tech: 'id, manufacturer, model, updatedAt',
    })
    this.version(4).stores({
      entries: 'id, date, updatedAt',
      items: 'id, kind, forDate, updatedAt',
      preps: 'forDate, updatedAt',
      lists: 'id, kind, updatedAt',
      tech: null, // technical calculator removed
    })
  }
}
export const db = new AppDB()

export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`)

export const live = (list: TimeEntry[]) => list.filter(e => !e.deletedAt)
export const entriesBetween = async (from: string, to: string) =>
  live(await db.entries.where('date').between(from, to, true, true).toArray())
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)

export async function saveEntry(e: Partial<TimeEntry> & { date: string }): Promise<TimeEntry> {
  const now = Date.now()
  const full: TimeEntry = {
    id: e.id ?? uuid(), chantier: '', breakMin: 0, notes: '', createdAt: now, ...e, updatedAt: now,
  } as TimeEntry
  await db.entries.put(full)
  return full
}
export const deleteEntry = (id: string) => db.entries.update(id, { deletedAt: Date.now(), updatedAt: Date.now() })

/** Most recent chantier names (for quick selection) */
export async function recentChantiers(limit = 12): Promise<string[]> {
  const all = live(await db.entries.orderBy('updatedAt').reverse().limit(300).toArray())
  const seen: string[] = []
  for (const e of all) {
    const n = e.chantier.trim()
    if (n && !seen.some(s => s.toLowerCase() === n.toLowerCase())) seen.push(n)
    if (seen.length >= limit) break
  }
  return seen
}

export type ActionKind = 'startGreen' | 'leaveGreen' | 'startChantier' | 'finishChantier' | 'finishDay'

export const allowedActions: Record<Phase, ActionKind[]> = {
  idle: ['startGreen', 'startChantier'],
  atGreen: ['leaveGreen', 'startChantier', 'finishDay'],
  travelling: ['startChantier', 'finishDay'],
  atChantier: ['finishChantier', 'finishDay'],
  returning: ['finishDay'],
  done: ['startGreen', 'startChantier'],   // a new entry (2nd chantier the same day)
}

/** The currently open entry of today (not finished), if any */
export async function openEntryToday(): Promise<TimeEntry | undefined> {
  const today = fmtDate(new Date())
  const list = await entriesBetween(today, today)
  return [...list].reverse().find(e => !e.endOfDay)
}

/** Returns an error key, or null on success. */
export async function pressAction(kind: ActionKind, chantier: string): Promise<string | null> {
  const now = new Date(), date = fmtDate(now), t = fmtTime(now)
  const open = await openEntryToday()
  const phase = phaseOf(open)
  if (!allowedActions[phase].includes(kind)) return 'errAction'
  const name = chantier.trim()
  switch (kind) {
    case 'startGreen':
      await saveEntry({ date, chantier: name, greenArrival: t }); return null
    case 'leaveGreen':
      await saveEntry({ ...open!, greenDeparture: t }); return null
    case 'startChantier':
      if (!name && !open?.chantier) return 'errNeedChantier'
      if (open) await saveEntry({ ...open, chantier: name || open.chantier, chantierArrival: t })
      else await saveEntry({ date, chantier: name, chantierArrival: t })
      return null
    case 'finishChantier':
      await saveEntry({ ...open!, chantierDeparture: t }); return null
    case 'finishDay':
      await saveEntry({ ...open!, endOfDay: t }); return null
  }
}
