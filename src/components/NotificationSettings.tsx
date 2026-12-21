import { useEffect, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { isNative, permission, requestPermission, type Perm } from '../lib/notify'
import { useReminderState } from '../lib/useReminders'

export default function NotificationSettings() {
  const { t } = useI18n()
  const [list, update] = useReminderState()
  const [perm, setPerm] = useState<Perm>('prompt')
  useEffect(() => { permission().then(setPerm) }, [])
  const change = (i: number, patch: object) => { update(list.map((r, k) => (k === i ? { ...r, ...patch } : r))); window.dispatchEvent(new Event('ep-reminders')) }
  const label = (id: string) => (id === 'friday' ? t.rem_friday_name : (t[`rem_${id}` as 'rem_materials'] as string))
  return (
    <div className="card space-y-3">
      <div className="h-sec">{t.notifTitle}</div>
      {perm === 'granted' ? <p className="text-sm text-emerald-600 dark:text-emerald-400">✓ {t.notifGranted}</p>
        : perm === 'unsupported' ? <p className="text-sm text-red-500">{t.notifUnsupported}</p>
        : <><button className="btn-primary w-full" onClick={async () => { setPerm(await requestPermission()); window.dispatchEvent(new Event('ep-reminders')) }}>{t.notifPermission}</button>
            {perm === 'denied' && <p className="text-sm text-red-500">{t.notifDenied}</p>}</>}
      {list.map((r, i) => (
        <div key={r.id} className="flex items-center gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
          <button aria-pressed={r.enabled} aria-label={`${t.notifOn}: ${label(r.id)}`} onClick={() => change(i, { enabled: !r.enabled })}
            className={`h-8 w-14 shrink-0 rounded-full p-1 transition-colors ${r.enabled ? 'bg-emerald-500' : 'bg-slate-400'}`}>
            <span className={`block h-6 w-6 rounded-full bg-white transition-transform ${r.enabled ? 'translate-x-6' : ''}`} /></button>
          <div className="min-w-0 flex-1 text-sm font-semibold">{label(r.id)}</div>
          <input aria-label={`${t.notifTime}: ${label(r.id)}`} type="time" value={r.time} className="!w-36" onChange={e => e.target.value && change(i, { time: e.target.value })} />
        </div>
      ))}
      <p className="text-xs text-slate-500">{isNative() ? t.notifLimitNative : t.notifLimitWeb}</p>
    </div>
  )
}
