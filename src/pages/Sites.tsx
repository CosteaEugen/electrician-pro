import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useI18n } from '../lib/i18n'
import { db } from '../lib/db'
import { addPhoto, deletePhoto, photosOf } from '../lib/photos'
import { useChantiers } from '../lib/useChantiers'
import { deleteFolder, folderPath, hasFolders, syncFolder } from '../lib/folder'
import { navTarget, parseShared } from '../lib/address'
import type { Site } from '../lib/types'

/** One folder per chantier: address, notes and photos, mirrored into the phone's Documents. */
export default function Sites() {
  const { t } = useI18n()
  const known = useChantiers()
  const loc = useLocation(); const go = useNavigate()
  const shared = (loc.state as { shared?: string } | null)?.shared
  const [open, setOpen] = useState('')
  const [fresh, setFresh] = useState('')
  const [address, setAddress] = useState(''); const [notes, setNotes] = useState('')
  const [big, setBig] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const photos = useLiveQuery(() => photosOf(open), [open]) ?? []
  const sites = useLiveQuery(() => db.sites.toArray(), []) ?? []
  const counts = useLiveQuery(async () => (await db.photos.toArray()).filter(p => !p.deletedAt).reduce<Record<string, number>>((m, p) => ({ ...m, [p.chantier]: (m[p.chantier] ?? 0) + 1 }), {}), []) ?? {}

  useEffect(() => { let on = true; void db.sites.get(open).then(s => { if (on) { setAddress(s?.address ?? ''); setNotes(s?.notes ?? '') } }); return () => { on = false } }, [open])

  const mirror = async (name: string) => {
    try { await syncFolder(name, t); return true }
    catch (e) { setMsg(`${t.folderErr}: ${e instanceof Error ? e.message : e}`); return false }
  }
  const save = async (name: string, patch: Partial<Site>) => {
    const cur = await db.sites.get(name)
    await db.sites.put({ address: '', notes: '', ...cur, ...patch, name, updatedAt: Date.now(), deletedAt: undefined })
    await mirror(name)
  }
  /** Opens (and creates) a chantier folder; a shared address is stored in it. */
  const enter = async (raw: string) => {
    const typed = raw.trim()
    if (!typed) return
    const name = known.find(n => n.toLowerCase() === typed.toLowerCase()) ?? typed
    setFresh(''); setMsg(null)
    if (shared) { await save(name, { address: parseShared(shared) }); go('/sites', { replace: true }); setMsg(t.addressSaved) }
    else { const cur = await db.sites.get(name); if (!cur || cur.deletedAt) await save(name, {}) }
    setOpen(name)
    if (shared) setAddress(parseShared(shared))
  }
  const remove = async (name: string) => {
    if (!confirm(t.confirmDeleteFolder(name, counts[name] ?? 0))) return
    setOpen(''); setMsg(null)
    try { await deleteFolder(name); setMsg(t.folderDeleted(name)) }
    catch (e) { setMsg(`${t.folderDeleteErr}: ${e instanceof Error ? e.message : e}`) }
  }
  const add = async (files: FileList | null) => {
    if (!files?.length || !open) return
    setBusy(true); setMsg(null)
    try { for (const f of Array.from(files)) await addPhoto(open, f) }
    catch (e) { setMsg(`${t.photoErr}: ${e instanceof Error ? e.message : e}`) }
    await mirror(open)
    setBusy(false)
  }
  const navigate = () => {
    void save(open, { address: address.trim() })
    const url = navTarget(address, hasFolders())
    if (url.startsWith('geo:')) window.location.href = url
    else window.open(url, '_blank')
  }
  const picker = (label: string, camera: boolean) => (
    <label className="btn-primary !mb-0 flex min-h-[56px] cursor-pointer items-center justify-center text-center !text-slate-900">
      {label}<input type="file" accept="image/*" className="sr-only" multiple={!camera} {...(camera ? { capture: 'environment' as const } : {})} onChange={e => { void add(e.target.files); e.target.value = '' }} />
    </label>)

  if (!open || shared) return (
    <div className="space-y-4">
      {shared && <div role="status" className="card border-volt"><div className="h-sec">{t.addressReceived}</div><p className="break-words text-sm">{parseShared(shared)}</p><p className="mt-2 text-sm font-semibold">{t.addressWhich}</p></div>}
      <form className="card space-y-3" onSubmit={e => { e.preventDefault(); void enter(fresh) }}>
        <div><label htmlFor="site-new">{t.newFolder}</label>
          <input id="site-new" value={fresh} onChange={e => setFresh(e.target.value)} placeholder={t.chantierPh} /></div>
        <button className="btn-primary w-full" disabled={!fresh.trim()}>📁 {t.createFolder}</button>
      </form>
      <div className="grid grid-cols-2 gap-3">{known.map(n => (
        <button key={n} type="button" onClick={() => void enter(n)} onContextMenu={e => { e.preventDefault(); if (!shared) void remove(n) }}
          className="card min-h-[104px] select-none text-left [-webkit-touch-callout:none]">
          <div className="text-3xl" aria-hidden>📁</div><div className="break-words font-bold">{n}</div>
          <div className="text-xs text-slate-500">{t.photos}: {counts[n] ?? 0}{sites.find(s => s.name === n)?.address ? ' · 📍' : ''}</div></button>))}</div>
      {known.length > 0 && !shared && <p className="text-center text-xs text-slate-500">{t.holdToDelete}</p>}
      {msg && <p role="status" className="rounded-lg bg-slate-200 p-3 text-sm dark:bg-slate-800">{msg}</p>}
    </div>
  )

  return (
    <div className="space-y-4">
      <button type="button" className="btn-ghost" onClick={() => { setOpen(''); setMsg(null) }}>‹ {t.allFolders}</button>
      <h2 className="break-words text-xl font-extrabold">📁 {open}</h2>
      <div className="card space-y-3">
        <div><label htmlFor="site-address">{t.address}</label>
          <textarea id="site-address" rows={2} value={address} onChange={e => setAddress(e.target.value)} onBlur={() => void save(open, { address: address.trim() })} placeholder={t.addressPh} /></div>
        <button className="btn-ghost w-full" disabled={!address.trim()} onClick={navigate}>🧭 {t.navigate}</button>
        <button className="btn-ghost w-full" onClick={() => window.open('https://www.google.com/maps', '_blank')}>🗺 {t.searchMaps}</button>
        <p className="text-xs text-slate-500">{t.shareHint}</p>
      </div>
      <div className="card"><label htmlFor="site-notes">{t.notes}</label>
        <textarea id="site-notes" rows={4} value={notes} onChange={e => setNotes(e.target.value)} onBlur={() => void save(open, { notes })} /></div>
      <div className="card space-y-3">
        <div className="h-sec">{t.photos} ({photos.length})</div>
        <div className="grid grid-cols-2 gap-3">{picker(`📷 ${t.takePhoto}`, true)}{picker(`🖼 ${t.fromGallery}`, false)}</div>
        {busy && <p className="text-sm text-slate-500">…</p>}
        <div className="grid grid-cols-3 gap-2">{photos.map(p => (
          <button key={p.id} type="button" onClick={() => setBig(p.id)} className="aspect-square overflow-hidden rounded-lg">
            <img src={p.data} alt={`${open} ${p.date}`} className="h-full w-full object-cover" /></button>))}</div>
      </div>
      {hasFolders() && <div className="card space-y-2">
        <button id="save-folder" className="btn-primary w-full" onClick={async () => { setMsg(null); if (await mirror(open)) setMsg(t.folderSaved(folderPath(open))) }}>💾 {t.saveFolder}</button>
        <p className="text-xs text-slate-500">{t.folderHint(folderPath(open))}</p></div>}
      {msg && <p role="status" className="rounded-lg bg-slate-200 p-3 text-sm dark:bg-slate-800">{msg}</p>}
      <button type="button" className="btn w-full bg-red-600 text-white" onClick={() => void remove(open)}>🗑 {t.deleteFolderBtn}</button>
      {photos.filter(p => p.id === big).map(p => (
        <div key={p.id} role="dialog" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/95 p-4">
          <img src={p.data} alt="" className="max-h-[70vh] max-w-full" />
          <div className="text-sm text-slate-300">{open} · {p.date}</div>
          <div className="flex gap-3">
            <button className="btn-ghost text-white" onClick={() => setBig(null)}>{t.close}</button>
            <button className="btn bg-red-600 text-white" onClick={async () => { if (confirm(t.confirmDeletePhoto)) { await deletePhoto(p.id); setBig(null); await mirror(open) } }}>{t.deletePhoto}</button>
          </div>
        </div>))}
    </div>
  )
}
