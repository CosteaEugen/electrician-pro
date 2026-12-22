import { describe, it, expect } from 'vitest'
import { DEFAULT_REMINDERS, nextReminders, textOf } from './notify'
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
