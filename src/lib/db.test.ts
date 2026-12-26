import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { db, pressAction, openEntryToday, recentChantiers, entriesBetween, deleteEntry , undoLast } from './db'
import { fmtDate } from './time'

beforeEach(async () => { await db.entries.clear() })

describe('time tracking flow', () => {
  it('runs a full day and keeps one entry', async () => {
    expect(await pressAction('leaveGreen', '')).toBe('errNoOpenDay')       // no day started yet
    expect(await pressAction('startGreen', '')).toBeNull()
    expect(await pressAction('startGreen', '')).toBe('errAlreadySet')      // no silent overwrite
    expect(await pressAction('leaveGreen', '')).toBeNull()
    expect(await pressAction('leaveGreen', '', true)).toBeNull()           // forced overwrite after user confirmation
    expect(await pressAction('startChantier', '')).toBe('errNeedChantier') // name required
    expect(await pressAction('startChantier', 'Dupont PV')).toBeNull()
    expect(await pressAction('finishChantier', '')).toBeNull()
    expect(await pressAction('finishDay', '')).toBeNull()
    const today = fmtDate(new Date())
    const list = await entriesBetween(today, today)
    expect(list).toHaveLength(1)
    const e = list[0]
    expect(e.chantier).toBe('Dupont PV')
    expect([e.greenArrival, e.greenDeparture, e.chantierArrival, e.chantierDeparture, e.endOfDay].every(Boolean)).toBe(true)
    expect(await openEntryToday()).toBeUndefined()
    expect(await pressAction('startChantier', 'Second job')).toBeNull()    // 2nd chantier same day -> new entry
    expect(await entriesBetween(today, today)).toHaveLength(2)
  })
  it('remembers recent chantiers (case-insensitive, no duplicates) and soft-deletes', async () => {
    await pressAction('startChantier', 'Alpha'); await pressAction('finishDay', '')
    await pressAction('startChantier', 'alpha'); await pressAction('finishDay', '')
    await pressAction('startChantier', 'Beta')
    expect((await recentChantiers()).map(x => x.toLowerCase()).sort()).toEqual(['alpha', 'beta'])
    const e = await openEntryToday(); await deleteEntry(e!.id)
    expect(await openEntryToday()).toBeUndefined()
  })
})

describe('next chantier (straight from one to the other)', () => {
  it('closes the current chantier, starts the next one and keeps one day', async () => {
    expect(await pressAction('nextChantier', 'B')).toBe('errNoOpenDay')
    await pressAction('startGreen', ''); await pressAction('startChantier', 'A')
    expect(await pressAction('nextChantier', '')).toBe('errNeedChantier')
    expect(await pressAction('nextChantier', 'B')).toBeNull()
    let e = (await openEntryToday())!
    expect(e.chantierDeparture).toBeTruthy(); expect(e.legs).toHaveLength(1); expect(e.legs![0]).toMatchObject({ chantier: 'B', arrival: e.chantierDeparture })
    expect(await pressAction('nextChantier', 'C')).toBeNull()
    e = (await openEntryToday())!
    expect(e.legs!.map(l => l.chantier)).toEqual(['B', 'C']); expect(e.legs![0].departure).toBe(e.legs![1].arrival)
    // the chantier buttons now work on the latest chantier
    expect(await pressAction('finishChantier', '')).toBeNull()
    expect((await openEntryToday())!.legs![1].departure).toBeTruthy()
    expect(await pressAction('finishChantier', '')).toBe('errAlreadySet')
    expect((await recentChantiers()).map(x => x.toLowerCase()).sort()).toEqual(['a', 'b', 'c'])
    expect(await db.entries.count()).toBe(1)
  })
  it('needs a first chantier before going to the next', async () => {
    await pressAction('startGreen', '')
    expect(await pressAction('nextChantier', 'B')).toBe('errNoChantierYet')
  })
})

describe('undo last punch', () => {
  it('removes a day it created and restores the previous state otherwise', async () => {
    await db.entries.clear()
    await pressAction('startGreen', 'A'); await pressAction('leaveGreen', 'A')
    expect(await undoLast()).toBe(true)
    const e = (await openEntryToday())!
    expect(e.greenArrival).toBeTruthy(); expect(e.greenDeparture).toBeUndefined()
    expect(await undoLast()).toBe(false) // only one step back
    await db.entries.clear(); await pressAction('startGreen', 'A'); await undoLast()
    expect(await openEntryToday()).toBeUndefined()
  })
})
