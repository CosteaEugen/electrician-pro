import { useEffect, useState } from 'react'
import { useI18n } from './i18n'
import { isNative, loadReminders, saveReminders, scheduleNative, webTick, type Reminder } from './notify'

export function useReminderState() {
  const [list, setList] = useState<Reminder[]>(loadReminders)
  const update = (l: Reminder[]) => { setList(l); saveReminders(l) }
  return [list, update] as const
}

/** Mount once (App): schedules native notifications, or ticks for web notifications. */
export function useReminderEngine() {
  const { t } = useI18n()
  const texts = { materials: t.rem_materials, tools: t.rem_tools, morning: t.rem_morning, endday: t.rem_endday, friday: t.rem_friday }
  const key = JSON.stringify([loadReminders(), texts, 'tick'])
  useEffect(() => {
    const run = () => {
      const list = loadReminders()
      if (isNative()) scheduleNative(list, texts, t.appName).catch(() => { /* ignore */ })
    }
    run()
    window.addEventListener('ep-reminders', run)
    const iv = isNative() ? undefined : setInterval(() => webTick(loadReminders(), texts, t.appName), 20000)
    return () => { window.removeEventListener('ep-reminders', run); if (iv) clearInterval(iv) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}
