import { useEffect, useState } from 'react'
import { useI18n } from './i18n'
import { applySchedule, isNative, loadReminders, saveReminders, webTick, type Reminder } from './notify'

export const useDefaultTexts = () => {
  const { t } = useI18n()
  return { materials: t.rem_materials, tools: t.rem_tools, morning: t.rem_morning, endday: t.rem_endday, friday: t.rem_friday } as Record<string, string>
}
export function useReminderState() {
  const [list, setList] = useState<Reminder[]>(loadReminders)
  const update = (l: Reminder[]) => { setList(l); saveReminders(l) }
  return [list, update] as const
}

/** Mount once (App): re-schedules on start / language change (native), or ticks while open (web). */
export function useReminderEngine() {
  const { t } = useI18n(); const defaults = useDefaultTexts()
  const lang = JSON.stringify(defaults)
  useEffect(() => {
    if (isNative()) { applySchedule(loadReminders(), defaults, t.appName).catch(() => { /* shown on the Notifications page */ }); return }
    const iv = setInterval(() => webTick(loadReminders(), defaults, t.appName), 20000)
    return () => clearInterval(iv)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])
}
