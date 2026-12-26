import { db } from './db'
import { shouldApply } from './sync'

/** Settings kept in the phone's storage. (The Supabase login is deliberately NOT included.) */
const SETTING_KEYS = ['ep.lang', 'ep.theme', 'ep.reminders', 'ep.notifPrefs', 'ep.goal', 'ep.forgot', 'ep.widget', 'ep.rate']
const TABLES = ['entries', 'items', 'preps', 'lists', 'photos', 'sites'] as const
export type BackupCounts = Record<(typeof TABLES)[number], number>
const LAST = 'ep.lastBackup'
const ls = () => (typeof localStorage === 'undefined' ? undefined : localStorage)

export const lastBackup = (): number | undefined => { const v = Number(ls()?.getItem(LAST)); return v > 0 ? v : undefined }

/** Everything the app stores (hours, materials, tomorrow lists, saved lists, settings) as one JSON text. */
export async function makeBackup(): Promise<{ json: string; counts: BackupCounts }> {
  const data: Record<string, unknown[]> = {}, counts = {} as BackupCounts
  for (const k of TABLES) { data[k] = await db.table(k).toArray(); counts[k] = data[k].length }
  const settings: Record<string, string> = {}
  for (const k of SETTING_KEYS) { const v = ls()?.getItem(k); if (v != null) settings[k] = v }
  const json = JSON.stringify({ app: 'electrician-pro', version: 1, exportedAt: new Date().toISOString(), data, settings })
  try { ls()?.setItem(LAST, String(Date.now())) } catch { /* ignore */ }
  return { json, counts }
}

/**
 * Restore from a backup text. Records are merged by id: a record from the file only replaces the phone's copy if it is newer
 * (or missing), so restoring never wipes newer work. Settings from the file are applied. Throws 'invalidBackup' for other files.
 */
export async function restoreBackup(text: string): Promise<BackupCounts> {
  let b: { app?: string; data?: Record<string, unknown>; settings?: Record<string, string> }
  try { b = JSON.parse(text) } catch { throw new Error('invalidBackup') }
  if (b?.app !== 'electrician-pro' || typeof b.data !== 'object' || b.data === null) throw new Error('invalidBackup')
  const counts = { entries: 0, items: 0, preps: 0, lists: 0, photos: 0, sites: 0 } as BackupCounts
  for (const k of TABLES) {
    const rows = b.data[k]
    if (rows === undefined) continue
    if (!Array.isArray(rows)) throw new Error('invalidBackup')
    const table = db.table(k), key = table.schema.primKey.keyPath as string
    for (const r of rows as Record<string, unknown>[]) {
      if (!r || typeof r !== 'object' || r[key] === undefined || typeof r.updatedAt !== 'number') throw new Error('invalidBackup')
    }
    for (const r of rows as Record<string, unknown>[]) {
      const cur = await table.get(r[key] as string)
      if (shouldApply(cur?.updatedAt, r.updatedAt as number)) { await table.put(r); counts[k]++ }
    }
  }
  for (const [k, v] of Object.entries(b.settings ?? {})) if (SETTING_KEYS.includes(k) && typeof v === 'string') try { ls()?.setItem(k, v) } catch { /* ignore */ }
  return counts
}
