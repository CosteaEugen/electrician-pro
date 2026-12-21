import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { fmtDate, fmtTime } from './time'

export interface Reminder { id: 'materials' | 'tools' | 'morning' | 'endday' | 'friday'; time: string; enabled: boolean; fridayOnly?: boolean }
export const DEFAULT_REMINDERS: Reminder[] = [
  { id: 'materials', time: '18:00', enabled: true },
  { id: 'tools', time: '20:00', enabled: true },
  { id: 'morning', time: '07:00', enabled: true },
  { id: 'endday', time: '16:30', enabled: true },
  { id: 'friday', time: '15:00', enabled: true, fridayOnly: true },
]
const KEY = 'ep.reminders'
export const loadReminders = (): Reminder[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null') as Reminder[] | null
    if (saved) return DEFAULT_REMINDERS.map(d => ({ ...d, ...saved.find(s => s.id === d.id), fridayOnly: d.fridayOnly }))
  } catch { /* ignore */ }
  return DEFAULT_REMINDERS
}
export const saveReminders = (r: Reminder[]) => { try { localStorage.setItem(KEY, JSON.stringify(r)); localStorage.setItem('ep.settingsUpdated', String(Date.now())) } catch { /* ignore */ } }

export const isNative = () => Capacitor.isNativePlatform()
/** weekdays a reminder fires on, as JS getDay() values (0=Sun). Work days Mon-Fri; Friday review only on Friday. */
export const daysOf = (r: Reminder) => (r.fridayOnly ? [5] : [1, 2, 3, 4, 5])

/** Next occurrences of enabled reminders after `now`, soonest first. */
export function nextReminders(list: Reminder[], now: Date, n = 3): { id: Reminder['id']; at: Date }[] {
  const out: { id: Reminder['id']; at: Date }[] = []
  for (const r of list.filter(x => x.enabled)) {
    const [h, m] = r.time.split(':').map(Number)
    for (let d = 0; d < 8; d++) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h, m)
      if (at > now && daysOf(r).includes(at.getDay())) { out.push({ id: r.id, at }); break }
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, n)
}

export type Perm = 'granted' | 'denied' | 'prompt' | 'unsupported'
export async function permission(): Promise<Perm> {
  if (isNative()) { const p = await LocalNotifications.checkPermissions(); return p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt' }
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission === 'default' ? 'prompt' : Notification.permission
}
export async function requestPermission(): Promise<Perm> {
  if (isNative()) { const p = await LocalNotifications.requestPermissions(); return p.display === 'granted' ? 'granted' : 'denied' }
  if (typeof Notification === 'undefined') return 'unsupported'
  const r = await Notification.requestPermission(); return r === 'default' ? 'prompt' : r
}

const ORDER = ['materials', 'tools', 'morning', 'endday', 'friday']
/** Native: let Android's alarm system deliver notifications (works with the app closed). */
export async function scheduleNative(list: Reminder[], texts: Record<string, string>, title: string) {
  const pending = await LocalNotifications.getPending()
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map(n => ({ id: n.id })) })
  if ((await LocalNotifications.checkPermissions()).display !== 'granted') return
  const notifications = list.filter(r => r.enabled).flatMap(r => {
    const [hour, minute] = r.time.split(':').map(Number)
    return daysOf(r).map(d => ({
      id: (ORDER.indexOf(r.id) + 1) * 10 + d, title, body: texts[r.id],
      schedule: { on: { weekday: d + 1, hour, minute }, allowWhileIdle: true }, // Capacitor weekday: 1=Sunday
    }))
  })
  if (notifications.length) await LocalNotifications.schedule({ notifications })
}

/** Web/PWA: called every ~20 s while the app is open. */
export function webTick(list: Reminder[], texts: Record<string, string>, title: string, now = new Date()) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  const hm = fmtTime(now), today = fmtDate(now)
  for (const r of list) {
    if (!r.enabled || r.time !== hm || !daysOf(r).includes(now.getDay())) continue
    const k = `ep.fired.${r.id}`
    if (localStorage.getItem(k) === today) continue
    localStorage.setItem(k, today)
    const show = () => navigator.serviceWorker?.ready.then(reg => reg.showNotification(title, { body: texts[r.id], icon: '/icon-192.png', tag: r.id })).catch(() => new Notification(title, { body: texts[r.id] }))
    show()
  }
}
