import { useI18n } from '../lib/i18n'
import NotificationSettings from '../components/NotificationSettings'
import CloudSettings from '../components/CloudSettings'

export default function Settings() {
  const { t, lang, setLang, theme, setTheme } = useI18n()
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
      <NotificationSettings />
      <CloudSettings />
      <p className="text-xs text-slate-500">{t.offlineNote}</p>
    </div>
  )
}
