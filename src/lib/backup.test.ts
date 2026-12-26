import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { db } from './db'
import { makeBackup, restoreBackup } from './backup'

const entry = (id: string, updatedAt: number, chantier = 'A') => ({ id, date: '2026-12-21', chantier, breakMin: 0, notes: '', createdAt: 1, updatedAt })
beforeEach(async () => { await Promise.all([db.entries.clear(), db.items.clear(), db.preps.clear(), db.lists.clear()]) })

describe('backup / restore', () => {
  it('round-trips everything after the data was lost', async () => {
    await db.entries.put({ ...entry('e1', 5), legs: [{ chantier: 'B', arrival: '10:00' }] })
    await db.items.put({ id: 'i1', kind: 'material', forDate: '2026-12-22', name: 'Invertor', prepared: false, remindAt: 99, createdAt: 1, updatedAt: 2 })
    await db.preps.put({ forDate: '2026-12-22', chantier: 'X', notes: 'n', updatedAt: 3 } as never)
    const { json, counts } = await makeBackup()
    expect(counts).toMatchObject({ entries: 1, items: 1, preps: 1, lists: 0 })
    await Promise.all([db.entries.clear(), db.items.clear(), db.preps.clear()])      // "reinstalled the app"
    expect(await restoreBackup(json)).toMatchObject({ entries: 1, items: 1, preps: 1, lists: 0 })
    expect((await db.entries.get('e1'))!.legs![0].chantier).toBe('B'); expect((await db.items.get('i1'))!.remindAt).toBe(99); expect(await db.preps.get('2026-12-22')).toBeTruthy()
  })
  it('never overwrites newer work on the phone, and is safe to run twice', async () => {
    await db.entries.put(entry('e1', 5, 'old')); const { json } = await makeBackup()
    await db.entries.put(entry('e1', 9, 'newer'))
    expect((await restoreBackup(json)).entries).toBe(0); expect((await db.entries.get('e1'))!.chantier).toBe('newer')
    await db.entries.clear(); await restoreBackup(json); await restoreBackup(json); expect(await db.entries.count()).toBe(1)
  })
  it('rejects files that are not a backup, without touching the data', async () => {
    await db.entries.put(entry('e1', 5))
    for (const bad of ['nu e json', '{"a":1}', JSON.stringify({ app: 'electrician-pro', data: { entries: [{ nokey: 1 }] } }), JSON.stringify({ app: 'electrician-pro', data: { entries: 'x' } })])
      await expect(restoreBackup(bad)).rejects.toThrow('invalidBackup')
    expect(await db.entries.count()).toBe(1)
  })
})
