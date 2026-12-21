import { useLiveQuery } from 'dexie-react-hooks'
import { db, uuid } from './db'
import { MANUFACTURERS, validateRecord } from './tech'
import type { TechRecord } from './types'

export const useTechRecords = () => useLiveQuery(async () => (await db.tech.toArray()).filter(r => !r.deletedAt), [], [] as TechRecord[])
export async function saveRecord(r: Partial<TechRecord>): Promise<string | null> {
  const err = validateRecord(r); if (err) return err
  const clean = Object.fromEntries(Object.entries(r).filter(([, v]) => v !== '' && v !== undefined && v !== null && !(typeof v === 'number' && Number.isNaN(v))))
  const prev = r.id ? await db.tech.get(r.id) : undefined
  // editing a verified record puts it back to "pending": the manual check applied to the old values
  const changed = prev && JSON.stringify({ ...prev, updatedAt: 0, verification: '', verifiedAt: 0 }) !== JSON.stringify({ ...prev, ...clean, updatedAt: 0, verification: '', verifiedAt: 0 })
  await db.tech.put({ verification: 'pending', ...prev, ...clean, ...(changed ? { verification: 'pending', verifiedAt: undefined } : {}), id: r.id ?? uuid(), updatedAt: Date.now() } as TechRecord)
  return null
}
export const setVerification = (id: string, v: TechRecord['verification']) =>
  db.tech.update(id, { verification: v, verifiedAt: v === 'verified' ? Date.now() : undefined, updatedAt: Date.now() })
export const deleteRecord = (id: string) => db.tech.update(id, { deletedAt: Date.now(), updatedAt: Date.now() })

export const exportRecords = async () => JSON.stringify({ app: 'electrician-pro', version: 1, records: (await db.tech.toArray()).filter(r => !r.deletedAt) }, null, 2)
/** Imported records are always "pending": a human must verify them again. Invalid records (e.g. without source/page/revision) are skipped. */
export async function importRecords(text: string): Promise<number | 'invalid'> {
  try {
    const j = JSON.parse(text); if (j?.app !== 'electrician-pro' || !Array.isArray(j.records)) return 'invalid'
    let n = 0
    for (const r of j.records as TechRecord[]) {
      if (!(MANUFACTURERS as readonly string[]).includes(r.manufacturer) || validateRecord(r)) continue
      await db.tech.put({ ...r, id: uuid(), verification: 'pending', verifiedAt: undefined, updatedAt: Date.now(), deletedAt: undefined }); n++
    }
    return n
  } catch { return 'invalid' }
}
