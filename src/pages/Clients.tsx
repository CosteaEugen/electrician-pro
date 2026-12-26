import { useState } from 'react'
import { useI18n } from '../lib/i18n'
import { db, entriesBetween } from '../lib/db'
import { photosOf } from '../lib/photos'
import { chantierDetail } from '../lib/reportData'
import { calc, chantierShares, fmtDur } from '../lib/time'
import { downloadFile } from '../lib/files'
import { saveInFolder } from '../lib/folder'
import { useChantiers } from '../lib/useChantiers'
import SignaturePad from '../components/SignaturePad'

const loadRate = () => { try { return localStorage.getItem('ep.rate') ?? '' } catch { return '' } }

/** Optional client tools, kept apart from the daily screens. */
export default function Clients() {
  const { t } = useI18n()
  const known = useChantiers()
  const [chantier, setChantier] = useState(''); const [client, setClient] = useState(''); const [work, setWork] = useState('')
  const [rate, setRate] = useState(loadRate)
  const [withPhotos, setWithPhotos] = useState(true)
  const [sig, setSig] = useState<string>()
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null)

  const make = async () => {
    setBusy(true); setMsg(null)
    try {
      const all = await entriesBetween('0000-00-00', '9999-99-99')
      const low = chantier.toLowerCase()
      const min = all.reduce((s, e) => s + chantierShares(calc(e)).filter(x => x.chantier.toLowerCase() === low).reduce((a, x) => a + x.min, 0), 0)
      const r = Number(rate.replace(',', '.'))
      const R = await import('../lib/report')
      const pdf = await R.clientReportPdf({
        chantier, client: client.trim(), work, signature: sig,
        address: (await db.sites.get(chantier))?.address ?? '',
        table: chantierDetail(all, chantier, t),
        photos: withPhotos ? (await photosOf(chantier)).map(p => p.data) : [],
        estimate: r > 0 ? `${fmtDur(min)} x ${r.toFixed(2)} EUR = ${(min / 60 * r).toFixed(2)} EUR` : undefined,
      }, t)
      const file = `raport-client-${chantier.replace(/[^a-z0-9]+/gi, '-')}.pdf`
      await saveInFolder(chantier, file, pdf).catch(() => { /* the share sheet below still works */ })
      await downloadFile(`raport-client-${chantier.replace(/[^a-z0-9]+/gi, '-')}.pdf`, pdf, 'application/pdf')
      setMsg(t.exportedOk)
    } catch (e) { setMsg(`${t.syncErr}: ${e instanceof Error ? e.message : e}`) } finally { setBusy(false) }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">{t.clientsHint}</p>
      <div className="card space-y-3">
        <div><label htmlFor="cl-ch">{t.chantierName}</label>
          <select id="cl-ch" value={chantier} onChange={e => setChantier(e.target.value)}><option value="">{t.chooseChantier}</option>{known.map(n => <option key={n}>{n}</option>)}</select></div>
        <div><label htmlFor="cl-name">{t.clientName}</label><input id="cl-name" value={client} onChange={e => setClient(e.target.value)} /></div>
        <div><label htmlFor="cl-work">{t.workDone}</label><textarea id="cl-work" rows={4} value={work} onChange={e => setWork(e.target.value)} /></div>
        <div><label htmlFor="cl-rate">{t.hourRate}</label>
          <input id="cl-rate" inputMode="decimal" value={rate} onChange={e => { setRate(e.target.value); try { localStorage.setItem('ep.rate', e.target.value) } catch { /* ignore */ } }} />
          <p className="mt-1 text-xs text-slate-500">{t.notInvoice}</p></div>
        <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" className="h-5 w-5" checked={withPhotos} onChange={e => setWithPhotos(e.target.checked)} />{t.includePhotos}</label>
        <SignaturePad label={t.clientSignature} clear={t.clearSignature} onChange={setSig} />
        <button className="btn-primary min-h-[56px] w-full" disabled={!chantier || busy} onClick={make}>📄 {t.clientReport} PDF</button>
        {msg && <p role="status" className="text-sm text-slate-500">{msg}</p>}
      </div>
    </div>
  )
}
