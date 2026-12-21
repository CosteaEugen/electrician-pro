import { useMemo, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { ALL_FIELDS, compareDesign, isFilled, lookup, MANUFACTURERS, sectionsFor, type Field, type Selection } from '../lib/tech'
import { deleteRecord, exportRecords, importRecords, saveRecord, setVerification, useTechRecords } from '../lib/techStore'
import { downloadFile } from '../lib/files'
import type { Section, TechRecord } from '../lib/types'

const SEC_LABEL: Record<Section, 'secGrid' | 'secEps' | 'secBattery'> = { grid: 'secGrid', eps: 'secEps', battery: 'secBattery' }

function Source({ r }: { r: TechRecord }) {
  const { t } = useI18n()
  return (
    <div className="rounded-lg bg-slate-100 p-2 text-xs dark:bg-slate-800">
      <b>{t.src}:</b> {r.sourceDoc} · {t.srcPage} {r.sourcePage} · {t.srcRevision} {r.sourceRevision}
      {r.sourceUrl && <> · <a className="underline" href={r.sourceUrl} target="_blank" rel="noreferrer">{t.openDoc}</a></>}
    </div>
  )
}
function Verify({ r }: { r: TechRecord }) {
  const { t } = useI18n(); const ok = r.verification === 'verified'
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={`rounded-full px-2 py-1 text-xs font-bold ${ok ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/20 text-amber-700 dark:text-amber-400'}`}>
        {ok ? `✓ ${t.ver_verified}${r.verifiedAt ? ` (${new Date(r.verifiedAt).toLocaleDateString(t.locale)})` : ''}` : `⚠ ${t.ver_pending}`}</span>
      <button className="btn-ghost !min-h-[40px] text-xs" onClick={() => setVerification(r.id, ok ? 'pending' : 'verified')}>{ok ? t.markPending : t.markVerified}</button>
    </div>
  )
}

function Calculator({ records }: { records: TechRecord[] }) {
  const { t } = useI18n()
  const [sel, setSel] = useState<Selection>({ manufacturer: MANUFACTURERS[0], model: '', generation: '', phases: 3, eps: false, battery: false })
  const [design, setDesign] = useState<Record<string, { poles: string; rated: string; ok: boolean }>>({})
  const set = (p: Partial<Selection>) => setSel({ ...sel, ...p })
  const models = useMemo(() => [...new Set(records.filter(r => r.manufacturer === sel.manufacturer).map(r => r.model))], [records, sel.manufacturer])
  const gens = useMemo(() => [...new Set(records.filter(r => r.manufacturer === sel.manufacturer && r.model.toLowerCase() === sel.model.toLowerCase()).map(r => r.generation))], [records, sel.manufacturer, sel.model])

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <div><label htmlFor="c-m">{t.manufacturer}</label><select id="c-m" value={sel.manufacturer} onChange={e => set({ manufacturer: e.target.value, model: '', generation: '' })}>{MANUFACTURERS.map(m => <option key={m}>{m}</option>)}</select></div>
        <div><label htmlFor="c-model">{t.model}</label><input id="c-model" list="c-models" value={sel.model} onChange={e => set({ model: e.target.value, generation: '' })} autoCapitalize="none" /><datalist id="c-models">{models.map(m => <option key={m} value={m} />)}</datalist></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor="c-gen">{t.generation}</label><input id="c-gen" list="c-gens" value={sel.generation} onChange={e => set({ generation: e.target.value })} /><datalist id="c-gens">{gens.map(g => <option key={g} value={g} />)}</datalist></div>
          <div><label htmlFor="c-p">{t.powerKw}</label><input id="c-p" type="number" step="0.1" min="0" inputMode="decimal" value={sel.powerKw ?? ''} onChange={e => set({ powerKw: e.target.value ? Number(e.target.value) : undefined })} /></div>
        </div>
        <div><label htmlFor="c-ph">{t.phases}</label><select id="c-ph" value={sel.phases} onChange={e => set({ phases: Number(e.target.value) as 1 | 3 })}><option value={1}>{t.phase1}</option><option value={3}>{t.phase3}</option></select></div>
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div className="btn-ghost !bg-slate-200 dark:!bg-slate-800">{t.connGrid} ✓</div>
          {([['eps', t.connEps], ['battery', t.connBattery]] as const).map(([k, l]) => (
            <button key={k} aria-pressed={sel[k]} onClick={() => set({ [k]: !sel[k] })} className={sel[k] ? 'btn-primary' : 'btn-ghost'}>{l}</button>))}
        </div>
      </div>

      {sectionsFor(sel).map(section => {
        const res = lookup(records, sel, section); const d = design[section] ?? { poles: '', rated: '', ok: false }
        return (
          <div key={section} className="card space-y-3">
            <h2 className="font-bold">{t[SEC_LABEL[section]]}</h2>
            {res.status === 'insufficient' ? (
              <div role="alert" className="rounded-lg border border-red-500/50 bg-red-500/10 p-3">
                <div className="font-extrabold text-red-600 dark:text-red-400">{t.insufficient}</div>
                <div className="mt-1 text-sm">{t[`why_${res.reason}` as 'why_noModel']}</div></div>
            ) : (<>
              {ALL_FIELDS.map((f: Field) => (isFilled(res.record, f) ? (
                <div key={f} className="flex justify-between gap-3 border-b border-slate-100 py-1 text-sm dark:border-slate-800"><span className="text-slate-500">{t[`f_${f}` as 'f_rcd']}</span><b className="text-right">{String(res.record[f])}</b></div>
              ) : res.missing.includes(f) ? (
                <div key={f} className="flex justify-between gap-3 border-b border-slate-100 py-1 text-sm dark:border-slate-800"><span className="text-slate-500">{t[`f_${f}` as 'f_rcd']}</span><b className="text-right text-red-600 dark:text-red-400">{t.insufficient}</b></div>) : null))}
              <Source r={res.record} /><Verify r={res.record} />
              <p className="text-xs text-slate-500">{t.mfrNote}</p>
              <div className="space-y-2 rounded-lg border border-slate-300 p-3 dark:border-slate-700">
                <div className="h-sec">{t.designTitle}</div>
                <div className="grid grid-cols-2 gap-2">
                  <input aria-label={t.designPoles} placeholder={t.designPoles} type="number" min={1} max={4} value={d.poles} onChange={e => setDesign({ ...design, [section]: { ...d, poles: e.target.value } })} />
                  <input aria-label={t.designRated} placeholder={t.designRated} type="number" min={1} value={d.rated} onChange={e => setDesign({ ...design, [section]: { ...d, rated: e.target.value } })} /></div>
                {(d.poles || d.rated) && (() => {
                  const diffs = compareDesign(res.record, { poles: d.poles ? Number(d.poles) : undefined, ratedA: d.rated ? Number(d.rated) : undefined })
                  return diffs.length ? <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">⚠ {t.designDiff}</p> : <p className="text-sm text-emerald-600 dark:text-emerald-400">✓ {t.designOk}</p>
                })()}
                <label className="flex cursor-pointer items-center gap-3 !normal-case !tracking-normal"><input type="checkbox" className="!h-6 !min-h-0 !w-6" checked={d.ok} onChange={e => setDesign({ ...design, [section]: { ...d, ok: e.target.checked } })} /><span className="text-sm font-semibold">{t.designVerified}</span></label>
              </div>
            </>)}
          </div>)
      })}
      <div className="card"><div className="h-sec">{t.rgieTitle}</div>
        <ul className="list-disc space-y-1 pl-5 text-sm">{[t.rgie1, t.rgie2, t.rgie3, t.rgie4, t.rgie5].map((x, i) => <li key={i}>{x}</li>)}</ul></div>
    </div>
  )
}

const EMPTY = { manufacturer: MANUFACTURERS[0] as string, model: '', generation: '', phases: 3 as 1 | 3, section: 'grid' as Section, powerKw: '', breakerPoles: '', breakerRatedA: '', breakerCurve: '', rcd: '', cable: '', other: '', sourceDoc: '', sourcePage: '', sourceRevision: '', sourceUrl: '', notes: '' }

function Records({ records }: { records: TechRecord[] }) {
  const { t } = useI18n()
  const [f, setF] = useState<typeof EMPTY & { id?: string }>(EMPTY); const [open, setOpen] = useState(false); const [msg, setMsg] = useState<string | null>(null)
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const edit = (r: TechRecord) => { setF({ ...EMPTY, ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v === undefined ? '' : String(v)])), phases: r.phases, id: r.id } as never); setOpen(true); setMsg(null) }
  const submit = async () => {
    const err = await saveRecord({ id: f.id, manufacturer: f.manufacturer, model: f.model.trim(), generation: f.generation.trim(), phases: f.phases, section: f.section,
      powerKw: f.powerKw ? Number(f.powerKw) : undefined, breakerPoles: f.breakerPoles ? Number(f.breakerPoles) : undefined, breakerRatedA: f.breakerRatedA ? Number(f.breakerRatedA) : undefined,
      breakerCurve: f.breakerCurve.trim(), rcd: f.rcd.trim(), cable: f.cable.trim(), other: f.other.trim(), sourceDoc: f.sourceDoc.trim(), sourcePage: f.sourcePage.trim(),
      sourceRevision: f.sourceRevision.trim(), sourceUrl: f.sourceUrl.trim(), notes: f.notes.trim() })
    if (err) setMsg(t[err as 'recErrSource']); else { setOpen(false); setF(EMPTY); setMsg(null) }
  }
  const txt = (k: keyof typeof EMPTY, label: string, type = 'text') => <div key={k}><label htmlFor={`r-${k}`}>{label}</label><input id={`r-${k}`} type={type} inputMode={type === 'number' ? 'decimal' : undefined} value={f[k]} onChange={set(k)} /></div>
  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">{t.recDataNote}</p>
      <div className="grid grid-cols-3 gap-2">
        <button className="btn-primary" onClick={() => { setF(EMPTY); setOpen(true); setMsg(null) }}>+ {t.add}</button>
        <button className="btn-ghost" disabled={!records.length} onClick={async () => downloadFile('electrician-pro-tech.json', await exportRecords(), 'application/json')}>{t.exportRec}</button>
        <label className="btn-ghost cursor-pointer !normal-case !tracking-normal">{t.importRec}<input type="file" accept="application/json,.json" className="hidden" onChange={async e => {
          const file = e.target.files?.[0]; e.target.value = ''; if (!file) return
          const n = await importRecords(await file.text()); setMsg(n === 'invalid' ? t.importBad : t.importedN(n)) }} /></label>
      </div>
      {msg && !open && <p role="status" className="text-sm">{msg}</p>}
      {open && (
        <div className="card space-y-3"><h2 className="font-bold">{f.id ? t.editRecord : t.addRecord}</h2><p className="text-xs text-slate-500">{t.fieldsHint}</p>
          <div><label htmlFor="r-man">{t.manufacturer}</label><select id="r-man" value={f.manufacturer} onChange={set('manufacturer')}>{MANUFACTURERS.map(m => <option key={m}>{m}</option>)}</select></div>
          <div className="grid grid-cols-2 gap-3">{txt('model', t.model)}{txt('generation', t.generation)}</div>
          <div className="grid grid-cols-3 gap-3">
            <div><label htmlFor="r-ph">{t.phases}</label><select id="r-ph" value={f.phases} onChange={e => setF({ ...f, phases: Number(e.target.value) as 1 | 3 })}><option value={1}>{t.phase1}</option><option value={3}>{t.phase3}</option></select></div>
            <div><label htmlFor="r-sec">{t.section}</label><select id="r-sec" value={f.section} onChange={set('section')}><option value="grid">{t.secGrid}</option><option value="eps">{t.secEps}</option><option value="battery">{t.secBattery}</option></select></div>
            {txt('powerKw', 'kW', 'number')}</div>
          <div className="grid grid-cols-2 gap-3">{txt('breakerPoles', t.f_breakerPoles, 'number')}{txt('breakerRatedA', t.f_breakerRatedA, 'number')}</div>
          {txt('breakerCurve', t.f_breakerCurve)}{txt('rcd', t.f_rcd)}{txt('cable', t.f_cable)}{txt('other', t.f_other)}
          <div className="grid grid-cols-3 gap-3">{txt('sourceDoc', t.srcDoc)}{txt('sourcePage', t.srcPage)}{txt('sourceRevision', t.srcRevision)}</div>
          {txt('sourceUrl', t.srcUrl, 'url')}
          {msg && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{msg}</p>}
          <div className="grid grid-cols-2 gap-3"><button className="btn-ghost" onClick={() => setOpen(false)}>{t.cancel}</button><button className="btn-primary" onClick={submit}>{t.save}</button></div>
        </div>)}
      {records.length === 0 && !open && <p className="text-sm text-slate-500">{t.noRecords}</p>}
      {records.sort((a, b) => (a.manufacturer + a.model).localeCompare(b.manufacturer + b.model)).map(r => (
        <div key={r.id} className="card space-y-2">
          <div className="flex justify-between gap-2"><div><b>{r.manufacturer} {r.model}</b> · {r.generation} · {r.phases === 1 ? t.phase1 : t.phase3}{r.powerKw ? ` · ${r.powerKw} kW` : ''}<div className="text-xs text-slate-500">{t[SEC_LABEL[r.section]]}</div></div></div>
          <Source r={r} /><Verify r={r} />
          <div className="grid grid-cols-2 gap-2"><button className="btn-ghost" onClick={() => edit(r)}>{t.edit}</button><button className="btn-danger" onClick={() => { if (confirm(t.confirmDeleteItem)) deleteRecord(r.id) }}>{t.delete}</button></div>
        </div>))}
    </div>
  )
}

export default function Calc() {
  const { t } = useI18n(); const records = useTechRecords(); const [tab, setTab] = useState<'calc' | 'rec'>('calc')
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {([['calc', t.calcTab], ['rec', `${t.recTab} (${records.length})`]] as const).map(([k, l]) => <button key={k} aria-pressed={tab === k} className={tab === k ? 'btn-primary' : 'btn-ghost'} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'calc' ? <Calculator records={records} /> : <Records records={[...records]} />}
    </div>
  )
}
