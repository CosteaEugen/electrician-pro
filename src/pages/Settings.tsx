import { useI18n } from '../lib/i18n'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { isNative } from '../lib/notify'
import { loadGoal, saveGoal } from '../lib/goal'
import { lastBackup, makeBackup, restoreBackup } from '../lib/backup'
import { downloadFile } from '../lib/files'
import { fmtDate } from '../lib/time'
import { loadWidgetPrefs, saveWidgetPrefs, type WidgetPrefs } from '../lib/widget'
import { APP_VERSION } from '../lib/native'
import CloudSettings from '../components/CloudSettings'

export default function Settings() {
  const { t, lang, setLang, theme, setTheme } = useI18n()
  const [goal, setGoalState] = useState(loadGoal)
  const [bk, setBk] = useState<number | undefined>(lastBackup); const [bkMsg, setBkMsg] = useState<string | null>(null); const [bkErr, setBkErr] = useState(false)
  const saveBackup = async () => {
    setBkErr(false); setBkMsg(null)
    try {
      const { json, counts } = await makeBackup()
      await downloadFile(`electrician-pro-backup-${fmtDate(new Date())}.json`, json, 'application/json')
      setBk(lastBackup()); setBkMsg(t.backupDone(counts.entries + counts.items + counts.preps + counts.lists))
    } catch (e) { setBkErr(true); setBkMsg(e instanceof Error ? e.message : String(e)) }
  }
  const restore = async (f?: File) => {
    if (!f) return
    setBkErr(false); setBkMsg(null)
    try {
      const c = await restoreBackup(await f.text())
      setBkMsg(t.restoredOk(c.entries + c.items + c.preps + c.lists)); setTimeout(() => window.location.reload(), 1500)
    } catch (e) { setBkErr(true); setBkMsg(e instanceof Error && e.message === 'invalidBackup' ? t.backupInvalid : String(e)) }
  }
  const [wp, setWp] = useState(loadWidgetPrefs)
  const setW = (p: WidgetPrefs) => { setWp(p); saveWidgetPrefs(p) }
  const Seg = <T extends string>({ value, set, opts }: { value: T; set: (v: T) => void; opts: [T, string][] }) => (
    <div className="grid grid-cols-2 gap-2">
      {opts.map(([v, l]) => <button key={v} onClick={() => set(v)} aria-pressed={value === v} className={value === v ? 'btn-primary' : 'btn-ghost'}>{l}</button>)}
    </div>
  )
  return (
    <div className="space-y-4">
      <div className="card"><div className="h-sec">{t.language}</div>
        <Seg value={lang} set={setLang} opts={[['ro', 'Română'], ['fr', 'Français']]} /></div>
      <div className="card"><div className="h-sec">{t.theme}</div>
        <Seg value={theme} set={setTheme} opts={[['dark', t.dark], ['light', t.light]]} /></div>
      <div className="card space-y-2"><div className="h-sec">{t.weekGoal}</div>
        <div className="flex items-center gap-3"><input aria-label={t.weekGoal} type="number" inputMode="decimal" min={0} max={80} step={0.5} className="!w-28" value={goal}
          onChange={e => { const v = Math.min(80, Math.max(0, Number(e.target.value) || 0)); setGoalState(v); saveGoal(v) }} /><span className="text-sm text-slate-500">{t.hoursUnit}</span></div>
        <p className="text-xs text-slate-500">{t.goalHint}</p></div>
      <Link to="/notifications" className="card flex min-h-[56px] items-center justify-between font-semibold hover:border-volt"><span>🔔 {t.notifSettingsLink}</span><span>›</span></Link>
      {isNative() && <div className="card space-y-3"><div className="h-sec">{t.widgetSettings}</div>
        <div className="text-xs font-semibold text-slate-500">{t.widgetSize}</div>
        <div className="grid grid-cols-3 gap-2">{(['S', 'M', 'L'] as const).map(s => <button key={s} aria-pressed={wp.size === s} onClick={() => setW({ ...wp, size: s })} className={wp.size === s ? 'btn-primary' : 'btn-ghost'}>{s === 'S' ? t.sizeS : s === 'M' ? t.sizeM : t.sizeL}</button>)}</div>
        <div className="text-xs font-semibold text-slate-500">{t.widgetBg}</div>
        <Seg value={wp.light ? 'light' : 'dark'} set={v => setW({ ...wp, light: v === 'light' })} opts={[['dark', t.dark], ['light', t.light]]} />
        <p className="text-xs text-slate-500">{t.widgetHint}</p></div>}
      <div className="card space-y-3"><div className="h-sec">{t.backupTitle}</div>
        <p className="text-sm">{bk ? t.backupLast(new Date(bk).toLocaleString(t.locale)) : t.backupNever}</p>
        <button className="btn-primary w-full" onClick={saveBackup}>{t.backupSave}</button>
        <label className="btn-ghost flex w-full cursor-pointer items-center justify-center">{t.backupRestore}
          <input type="file" accept=".json,application/json" className="hidden" aria-label={t.backupRestore} onChange={e => { void restore(e.target.files?.[0]); e.target.value = '' }} /></label>
        {bkMsg && <p role={bkErr ? 'alert' : 'status'} className={`text-sm ${bkErr ? 'text-red-600 dark:text-red-400' : ''}`}>{bkMsg}</p>}
        <p className="text-xs text-slate-500">{t.backupHint}</p></div>
      <CloudSettings />
      <p className="text-xs text-slate-500">{t.offlineNote}</p>
      <p className="text-center text-xs text-slate-500">ELECTRICIAN PRO · {t.versionLabel} {APP_VERSION}</p>
    </div>
  )
}
