import { describe, it, expect } from 'vitest'
import { DEFAULT_REMINDERS, ITEM_BASE, dueSoon, fromLocalInput, itemNotifId, nextReminders, presetAt, textOf, toLocalInput } from './notify'
import type { Item } from './types'
describe('reminders', () => {
  it('defaults match the spec', () => {
    expect(DEFAULT_REMINDERS.find(r => r.id === 'materials')!.time).toBe('18:00'); expect(DEFAULT_REMINDERS.find(r => r.id === 'tools')!.time).toBe('20:00')
    expect(DEFAULT_REMINDERS.find(r => r.id === 'friday')!.days).toEqual([5])
  })
  it('next reminders: Monday 17:00 -> 18:00, 20:00, then Tuesday morning', () => {
    const n = nextReminders(DEFAULT_REMINDERS, new Date(2026, 11, 21, 17, 0), 3) // Mon 21 Dec 2026
    expect(n.map(x => x.id)).toEqual(['materials', 'tools', 'morning'])
  })
  it('friday review is skipped Mon-Thu and found on Friday', () => {
    const only = DEFAULT_REMINDERS.map(r => ({ ...r, enabled: r.id === 'friday' }))
    expect(nextReminders(only, new Date(2026, 11, 21, 8, 0))[0].at.getDay()).toBe(5)
    expect(nextReminders(only, new Date(2026, 11, 25, 14, 0))[0].at.getHours()).toBe(15)
  })
  it('disabled reminders never appear', () => expect(nextReminders(DEFAULT_REMINDERS.map(r => ({ ...r, enabled: false })), new Date())).toEqual([]))
  it('custom reminders: own text, own days, listed by time', () => {
    const custom = [{ id: 'c_1', time: '09:30', enabled: true, days: [2], text: 'Incarca scara' }]
    const n = nextReminders(custom, new Date(2026, 11, 21, 8, 0))  // Monday -> next Tuesday
    expect(n[0].at.getDay()).toBe(2); expect(n[0].at.getHours()).toBe(9)
    expect(textOf(custom[0], {})).toBe('Incarca scara')
  })
  it('text falls back to the built-in default and can be overridden', () => {
    expect(textOf(DEFAULT_REMINDERS[0], { materials: 'Default' })).toBe('Default')
    expect(textOf({ ...DEFAULT_REMINDERS[0], text: 'Mine' }, { materials: 'Default' })).toBe('Mine')
  })
  it('a reminder with no days never fires', () => expect(nextReminders([{ id: 'x', time: '10:00', enabled: true, days: [] }], new Date())).toEqual([]))
})

describe('item notifications', () => {
  const it0 = (o: Partial<Item>): Item => ({ id: 'a', kind: 'material', forDate: '2026-12-24', name: 'Invertor', prepared: false, createdAt: 1, updatedAt: 1, ...o })
  it('local input round-trips and presets point at 07:00 that day / 18:00 the day before', () => {
    const ms = fromLocalInput('2026-12-24T07:05')!
    expect(toLocalInput(ms)).toBe('2026-12-24T07:05'); expect(fromLocalInput('')).toBeUndefined()
    expect(toLocalInput(presetAt('2026-12-24', 'morning'))).toBe('2026-12-24T07:00')
    expect(toLocalInput(presetAt('2026-12-24', 'evening'))).toBe('2026-12-23T18:00')
    expect(toLocalInput(presetAt('2027-01-01', 'evening'))).toBe('2026-12-31T18:00')
  })
  it('only future, unprepared, undeleted items with a reminder are scheduled', () => {
    const now = 1000
    const list = [it0({ id: '1', remindAt: 2000 }), it0({ id: '2', remindAt: 500 }), it0({ id: '3', remindAt: 2000, prepared: true }), it0({ id: '4', remindAt: 2000, deletedAt: 5 }), it0({ id: '5' })]
    expect(dueSoon(list, now).map(i => i.id)).toEqual(['1'])
  })
  it('ids are stable, distinct and never collide with the recurring reminders', () => {
    expect(itemNotifId('abc')).toBe(itemNotifId('abc')); expect(itemNotifId('abc')).not.toBe(itemNotifId('abd'))
    expect(itemNotifId('x')).toBeGreaterThanOrEqual(ITEM_BASE); expect(itemNotifId('x')).toBeLessThan(2 ** 31)
  })
})

import { widgetPayload } from './widget'
import { ascii } from './reportData'
import { dict } from './i18n'
const RO = dict.ro
describe('home-screen widget list', () => {
  const mk = (o: Partial<Item>): Item => ({ id: 'x', kind: 'material', forDate: '2026-12-24', name: 'A', prepared: false, createdAt: 1, updatedAt: 1, ...o })
  it('lists only unprepared materials from today on, soonest first, with day / qty / reminder', () => {
    const now = new Date(2026, 11, 23, 12, 0)
    const p = widgetPayload([
      mk({ id: '1', name: 'Mâine A', forDate: '2026-12-24', qty: 2, unit: 'pcs', createdAt: 2 }),
      mk({ id: '2', name: 'Azi', forDate: '2026-12-23', createdAt: 5 }),
      mk({ id: '3', name: 'Ieri', forDate: '2026-12-22' }), mk({ id: '4', name: 'Gata', prepared: true }), mk({ id: '5', name: 'Sculă', kind: 'tool' }),
      mk({ id: '6', name: 'Invertor', forDate: '2026-12-26', remindAt: new Date(2026, 11, 26, 7, 5).getTime() }),
    ], RO, now)
    expect(p.items.map(i => i.n)).toEqual(['Azi', 'Mâine A', 'Invertor'])
    expect(p.items[1].s).toBe('Mâine · 2 buc.'); expect(p.items[2].s).toBe('26.12 · 🔔 07:05'); expect(p.count).toBe(3)
  })
})

describe('export text is plain ASCII', () => {
  it('drops Romanian and French accents and fancy symbols', () => {
    expect(ascii('Șantier Ștefan – Pauză, țeavă, înapoi, âă')).toBe('Santier Stefan - Pauza, teava, inapoi, aa')
    expect(ascii('Détail à l’heure → café «x» …')).toBe("Detail a l'heure > cafe \"x\" ...")
    expect(ascii('Raport 24.12.2026 · 9h00')).toBe('Raport 24.12.2026 - 9h00')
  })
})
