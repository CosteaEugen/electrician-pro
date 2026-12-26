import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useI18n } from '../lib/i18n'
import { db } from '../lib/db'
import { addPhoto, deletePhoto, photosOf } from '../lib/photos'
import { useChantiers } from '../lib/useChantiers'

export default function Sites() {
  const { t } = useI18n()
  const known = useChantiers()
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [big, setBig] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const key = known.find(n => n.toLowerCase() === name.trim().toLowerCase()) ?? name.trim()
  const photos = useLiveQuery(() => photosOf(key), [key]) ?? []
  useEffect(() => { let on = true; void db.sites.get(key).then(s => { if (on) setAddress(s?.address ?? '') }); return () => { on = false } }, [key])

  const saveAddress = () => { if (key) void db.sites.put({ name: key, address: address.trim(), updatedAt: Date.now() }) }
  const add = async (files: FileList | null) => {
    if (!files?.length || !key) return
    setBusy(true); setMsg(null)
    try { for (const f of Array.from(files)) await addPhoto(key, f) }
    catch (e) { setMsg(`${t.photoErr}: ${e instanceof Error ? e.message : e}`) }
    finally { setBusy(false) }
  }
  const picker = (label: string, camera: boolean) => (
    <label className="btn-primary !mb-0 flex min-h-[56px] cursor-pointer items-center justify-center text-center !text-slate-900">
      {label}<input type="file" accept="image/*" className="sr-only" multiple={!camera} {...(camera ? { capture: 'environment' as const } : {})} onChange={e => { void add(e.target.files); e.target.value = '' }} />
    </label>)

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <div><label htmlFor="site-name">{t.chantierName}</label>
          <input id="site-name" value={name} onChange={e => setName(e.target.value)} placeholder={t.chantierPh} /></div>
        {known.length > 0 && <div className="flex flex-wrap gap-2">{known.slice(0, 12).map(n => (
          <button key={n} type="button" onClick={() => setName(n)} className={`rounded-full border px-3 py-1.5 text-xs ${n === key ? 'border-volt bg-volt text-slate-900' : 'border-slate-300 dark:border-slate-700'}`}>{n}</button>))}</div>}
      </div>
      {!key ? <p className="text-center text-sm text-slate-500">{t.pickChantier}</p> : (
        <>
          <div className="card space-y-3">
            <div><label htmlFor="site-address">{t.address}</label>
              <input id="site-address" value={address} onChange={e => setAddress(e.target.value)} onBlur={saveAddress} placeholder={t.addressPh} /></div>
            <button className="btn-ghost w-full" disabled={!address.trim()} onClick={() => { saveAddress(); window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`, '_blank') }}>🧭 {t.navigate}</button>
          </div>
          <div className="card space-y-3">
            <div className="h-sec">{t.photos} ({photos.length})</div>
            <div className="grid grid-cols-2 gap-3">{picker(`📷 ${t.takePhoto}`, true)}{picker(`🖼 ${t.fromGallery}`, false)}</div>
            {busy && <p className="text-sm text-slate-500">…</p>}
            {msg && <p role="alert" className="text-sm text-red-500">{msg}</p>}
            <div className="grid grid-cols-3 gap-2">{photos.map(p => (
              <button key={p.id} type="button" onClick={() => setBig(p.id)} className="aspect-square overflow-hidden rounded-lg">
                <img src={p.data} alt={`${key} ${p.date}`} className="h-full w-full object-cover" /></button>))}</div>
          </div>
        </>
      )}
      {photos.filter(p => p.id === big).map(p => (
        <div key={p.id} role="dialog" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/95 p-4">
          <img src={p.data} alt="" className="max-h-[70vh] max-w-full" />
          <div className="text-sm text-slate-300">{key} · {p.date}</div>
          <div className="flex gap-3">
            <button className="btn-ghost text-white" onClick={() => setBig(null)}>{t.close}</button>
            <button className="btn bg-red-600 text-white" onClick={() => { if (confirm(t.confirmDeletePhoto)) { void deletePhoto(p.id); setBig(null) } }}>{t.deletePhoto}</button>
          </div>
        </div>))}
    </div>
  )
}
