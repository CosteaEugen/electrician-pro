import { registerPlugin } from '@capacitor/core'
import type { Item } from './types'
import type { Dict } from './i18n'
import { addDays, fmtDate, pad, parseDate } from './time'
import { isNative } from './notify'

export type WidgetPrefs = { size: 'S' | 'M' | 'L'; light: boolean }
const KEY = 'ep.widget'
export const loadWidgetPrefs = (): WidgetPrefs => { try { return { size: 'M', light: false, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { size: 'M', light: false } } }
export const saveWidgetPrefs = (p: WidgetPrefs) => { try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* ignore */ } window.dispatchEvent(new Event('ep-widget')) }

const Native = registerPlugin<{ update(o: { json: string }): Promise<void> }>('ItemsWidget')

/** Materials still to prepare, from today onwards, soonest day first — what the home-screen widget shows. */
export function widgetPayload(items: Item[], t: Dict, now = new Date(), prefs: WidgetPrefs = loadWidgetPrefs()) {
  const today = fmtDate(now), tomorrow = addDays(today, 1)
  const day = (d: string) => d === today ? t.today : d === tomorrow ? t.tomorrow : (() => { const x = parseDate(d); return `${pad(x.getDate())}.${pad(x.getMonth() + 1)}` })()
  const list = items.filter(i => i.kind === 'material' && !i.deletedAt && !i.prepared && i.forDate >= today)
    .sort((a, b) => a.forDate.localeCompare(b.forDate) || a.createdAt - b.createdAt)
  return {
    title: `⚡ ${t.materials}`, count: list.length, size: prefs.size, light: prefs.light, empty: t.widgetEmpty,
    items: list.map(i => ({
      id: i.id,
      n: i.name,
      s: [day(i.forDate), i.qty ? t.qtyText(i.qty, i.unit!) : '', i.remindAt ? `🔔 ${pad(new Date(i.remindAt).getHours())}:${pad(new Date(i.remindAt).getMinutes())}` : ''].filter(Boolean).join(' · '),
    })),
  }
}

export async function pushWidget(items: Item[], t: Dict) {
  if (!isNative()) return
  await Native.update({ json: JSON.stringify(widgetPayload(items, t)) })
}
