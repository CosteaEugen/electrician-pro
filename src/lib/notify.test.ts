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
import { ascii, chantierDetail, weekTable } from './reportData'
import { overtimeMin } from './goal'
import { forgotAt } from './notify'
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

describe('weekly target and overtime', () => {
  it('only minutes above the target count; 0 turns it off', () => {
    expect(overtimeMin(40 * 60 + 25, 40)).toBe(25); expect(overtimeMin(39 * 60, 40)).toBe(0); expect(overtimeMin(50 * 60, 0)).toBe(0); expect(overtimeMin(38 * 60 + 30, 38.5)).toBe(0)
  })
  it('week table gets an overtime column only when a target is set', () => {
    const e = (date: string, a: string, z: string) => ({ id: date, date, chantier: 'X', greenArrival: a, endOfDay: z, breakMin: 0, notes: '', createdAt: 0, updatedAt: 0 })
    const days = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'].map(d => e(d, '07:00', '16:00')) // 5 x 9h = 45h
    const withGoal = weekTable(days, RO, 40), without = weekTable(days, RO)
    expect(withGoal.head).toHaveLength(4); expect(withGoal.rows[0][2]).toBe('45h00'); expect(withGoal.rows[0][3]).toBe('5h00'); expect(without.head).toHaveLength(3)
  })
})
describe('forgot-to-finish reminder time', () => {
  const f = { enabled: true, time: '18:00' }
  it('uses the chosen time, or one hour from now when that has passed', () => {
    expect(forgotAt(f, new Date(2026, 11, 24, 7, 0)).getHours()).toBe(18)
    const late = forgotAt(f, new Date(2026, 11, 24, 19, 30)); expect(late.getHours()).toBe(20); expect(late.getMinutes()).toBe(30)
    expect(forgotAt(f, new Date(2026, 11, 24, 17, 59, 30)).getHours()).toBe(18) // < 1 min before: pushed to +1 h
  })
})
describe('job sheet', () => {
  it('lists every day of one chantier (case-insensitive) with time on site and share', () => {
    const base = { breakMin: 0, notes: 'n', createdAt: 0, updatedAt: 0 }
    const list = [
      { ...base, id: '1', date: '2026-12-21', chantier: 'Dupont', greenArrival: '07:00', chantierArrival: '08:00', chantierDeparture: '12:00', endOfDay: '12:30' },
      { ...base, id: '2', date: '2026-12-22', chantier: 'Autre', chantierArrival: '08:00', chantierDeparture: '10:00', endOfDay: '10:00', legs: [{ chantier: 'dupont', arrival: '10:30', departure: '12:30' }] },
      { ...base, id: '3', date: '2026-12-23', chantier: 'Martin', chantierArrival: '08:00', chantierDeparture: '09:00', endOfDay: '09:00' },
    ]
    const tb = chantierDetail(list, ' DUPONT ', RO)
    expect(tb.rows).toHaveLength(2); expect(tb.rows[0][3]).toBe('4h00'); expect(tb.rows[1][3]).toBe('2h00'); expect(tb.foot![3]).toBe('6h00')
    expect(chantierDetail(list, 'inconnu', RO).rows).toHaveLength(0)
  })
})
