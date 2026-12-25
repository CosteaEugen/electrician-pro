import { useState } from 'react'
import { useI18n } from '../lib/i18n'
import { isNative, requestPermission } from '../lib/notify'

const KEY = 'ep.welcomed'
const seen = () => { try { return localStorage.getItem(KEY) === '1' } catch { return true } }

export default function Welcome() {
  const { t } = useI18n()
  const [open, setOpen] = useState(() => !seen())
  const [perm, setPerm] = useState<string | null>(null)
  if (!open) return null
  const done = () => { try { localStorage.setItem(KEY, '1') } catch { /* ignore */ } setOpen(false) }
  const ask = async () => { try { setPerm(await requestPermission()) } catch { setPerm('denied') } }
  const rows: [string, string, string][] = [
    ['⏱️', t.wTimeT, t.wTimeD], ['📦', t.wItemsT, t.wItemsD], ['🔔', t.wNotifT, t.wNotifD], ['💾', t.wBackupT, t.wBackupD],
  ]
  return (
    <div role="dialog" aria-modal="true" aria-label={t.welcomeTitle} className="fixed inset-0 z-[60] overflow-y-auto bg-slate-900 p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] text-slate-100">
      <div className="mx-auto max-w-md space-y-5 pb-8">
        <div className="pt-4 text-center"><div className="text-6xl text-volt" aria-hidden>⚡</div>
          <h2 className="mt-2 text-2xl font-extrabold">{t.welcomeTitle}</h2><p className="mt-1 text-sm text-slate-400">{t.welcomeSub}</p></div>
        <ul className="space-y-3">{rows.map(([i, a, b]) => (
          <li key={a} className="flex gap-3 rounded-xl border border-slate-700 bg-slate-800 p-3">
            <span className="text-2xl" aria-hidden>{i}</span><div><div className="font-bold">{a}</div><div className="text-sm text-slate-400">{b}</div></div></li>))}</ul>
        {(isNative() || typeof Notification !== 'undefined') && perm !== 'granted' &&
          <button className="btn w-full min-h-[52px] bg-sky-600 text-white" onClick={ask}>🔔 {t.welcomeAllow}</button>}
        {perm === 'granted' && <p role="status" className="text-center text-sm text-green-400">✓ {t.welcomeAllowed}</p>}
        {perm === 'denied' && <p role="status" className="text-center text-sm text-amber-400">{t.welcomeDenied}</p>}
        <button className="btn-primary w-full min-h-[56px] text-base" onClick={done}>{t.welcomeStart}</button>
      </div>
    </div>
  )
}
