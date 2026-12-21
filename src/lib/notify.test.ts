import { describe, it, expect } from 'vitest'
import { DEFAULT_REMINDERS, nextReminders } from './notify'
describe('reminders', () => {
  it('defaults match the spec', () => {
    expect(DEFAULT_REMINDERS.find(r => r.id === 'materials')!.time).toBe('18:00'); expect(DEFAULT_REMINDERS.find(r => r.id === 'tools')!.time).toBe('20:00')
    expect(DEFAULT_REMINDERS.find(r => r.id === 'friday')!.fridayOnly).toBe(true)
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
})
