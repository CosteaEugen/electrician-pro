import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import { db } from './db'
import { listChantiers } from './chantiers'
import { deleteFolder } from './folder'

describe('chantier folders', () => {
  it('deleting hides the folder and its photos but keeps the hours; new hours bring it back', async () => {
    await db.entries.put({ id: 'e1', date: '2026-12-21', chantier: 'Dupont', breakMin: 0, notes: '', createdAt: 1, updatedAt: 1 })
    await db.photos.put({ id: 'p1', chantier: 'Dupont', date: '2026-12-21', data: 'data:x', updatedAt: 1 })
    expect(await listChantiers()).toEqual(['Dupont'])
    await deleteFolder('Dupont')
    expect(await listChantiers()).toEqual([])
    expect(await db.entries.count()).toBe(1)
    expect((await db.photos.get('p1'))!.data).toBe('')
    await db.entries.put({ id: 'e2', date: '2026-12-28', chantier: 'Dupont', breakMin: 0, notes: '', createdAt: Date.now() + 1000, updatedAt: Date.now() + 1000 })
    expect(await listChantiers()).toEqual(['Dupont'])
  })
})
