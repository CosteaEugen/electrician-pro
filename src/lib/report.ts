import type { Dict } from './i18n'
import type { Cell, Table } from './reportData'
import { fmtDur, calc, parseDate } from './time'
import type { Item, Prep, TimeEntry } from './types'
import fontUrl from '../assets/DejaVuSans.ttf?url'

// Heavy libraries are imported on demand so the app starts fast.
async function newPdf(landscape: boolean) {
  const [{ jsPDF }, autoTable] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' })
  // Unicode font: standard PDF fonts cannot print ă ș ț
  const buf = await (await fetch(fontUrl)).arrayBuffer()
  let bin = ''; const u8 = new Uint8Array(buf); for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000))
  doc.addFileToVFS('DejaVuSans.ttf', btoa(bin)); doc.addFont('DejaVuSans.ttf', 'DejaVu', 'normal'); doc.setFont('DejaVu')
  return { doc, table: autoTable.default }
}
type Pdf = Awaited<ReturnType<typeof newPdf>>
const head = (p: Pdf, title: string, sub: string, t: Dict) => {
  p.doc.setFontSize(16); p.doc.text(`${t.appName} – ${title}`, 14, 16)
  p.doc.setFontSize(9); p.doc.text(`${sub}  ·  ${t.generatedOn} ${new Date().toLocaleString(t.locale)}`, 14, 22)
  return 28
}
const lastY = (p: Pdf) => (p.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
function addTable(p: Pdf, tb: Table, y: number, fs = 8) {
  p.table(p.doc, { startY: y, head: [tb.head], body: tb.rows.map(r => r.map(String)), foot: tb.foot ? [tb.foot.map(String)] : undefined,
    styles: { font: 'DejaVu', fontSize: fs, cellPadding: 1.5 }, headStyles: { fillColor: [15, 23, 42], textColor: [245, 184, 0], font: 'DejaVu', fontStyle: 'normal' },
    footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], font: 'DejaVu', fontStyle: 'normal' }, margin: { left: 14, right: 14 } })
  return lastY(p) + 6
}
export async function tablesToPdf(title: string, sub: string, tables: { title?: string; table: Table }[], t: Dict, landscape = true): Promise<Blob> {
  const p = await newPdf(landscape); let y = head(p, title, sub, t)
  for (const x of tables) {
    if (x.title) { if (y > 175) { p.doc.addPage(); y = 16 } p.doc.setFontSize(11); p.doc.text(x.title, 14, y); y += 3 }
    y = addTable(p, x.table, y)
  }
  return p.doc.output('blob')
}

export async function tablesToXlsx(sheets: { name: string; table: Table }[]): Promise<Blob> {
  const { default: write } = await import('write-excel-file/universal-single-thread')
  const bold = { fontWeight: 'bold' as const }
  const cell = (v: Cell, b = false) => (typeof v === 'number' ? { type: Number, value: v, ...(b ? bold : {}) } : { type: String, value: String(v), ...(b ? bold : {}) })
  const data = sheets.map(s => ({
    sheet: s.name.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '),
    data: [s.table.head.map(h => ({ type: String, value: h, ...bold })), ...s.table.rows.map(r => r.map(v => cell(v))), ...(s.table.foot ? [s.table.foot.map(v => cell(v, true))] : [])],
    stickyRowsCount: 1,
  }))
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return await (write as any)(data).toBlob()
}

/** Simple daily work report (PDF): entries, totals, the day's materials/tools/documents, notes, signature. */
export async function dailyReportPdf(date: string, entries: TimeEntry[], items: Item[], prep: Prep | undefined, t: Dict): Promise<Blob> {
  const p = await newPdf(false)
  const day = parseDate(date).toLocaleDateString(t.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  let y = head(p, t.dailyReport, day, t)
  const total = entries.reduce((s, e) => s + calc(e).total, 0)
  for (const e of entries) {
    const c = calc(e)
    p.doc.setFontSize(11); p.doc.text(`${t.chantier}: ${e.chantier || '—'}`, 14, y); y += 2
    y = addTable(p, { head: [t.greenArrival, t.greenDeparture, t.chantierArrival, t.chantierDeparture, t.endOfDay, t.breakMin],
      rows: [[e.greenArrival ?? '–', e.greenDeparture ?? '–', e.chantierArrival ?? '–', e.chantierDeparture ?? '–', e.endOfDay ?? '–', e.breakMin]] }, y + 1, 9)
    y = addTable(p, { head: [t.depot, t.travel, t.atChantier, t.returnTravel, t.total], rows: [[fmtDur(c.depot), fmtDur(c.travel), fmtDur(c.chantier), fmtDur(c.returnTravel), fmtDur(c.total)]] }, y - 3, 9)
    if (e.notes) { p.doc.setFontSize(9); p.doc.text(`${t.notes}: ${e.notes}`, 14, y - 2, { maxWidth: 180 }); y += 8 }
  }
  p.doc.setFontSize(12); p.doc.text(`${t.total}: ${fmtDur(total)}`, 14, y); y += 8
  const kind = (k: string) => (k === 'material' ? t.materials : k === 'tool' ? t.tools : t.documents)
  if (items.length) {
    p.doc.setFontSize(11); p.doc.text(t.materialsOfDay, 14, y); y += 2
    y = addTable(p, { head: [t.colKind, t.itemName, t.colQty, t.colPrepared], rows: items.map(i => [kind(i.kind), i.name, i.qty ? t.qtyText(i.qty, i.unit!) : '', i.prepared ? t.yes : t.no]) }, y + 1, 9)
  }
  if (prep?.notes) { p.doc.setFontSize(9); p.doc.text(`${t.notes}: ${prep.notes}`, 14, y, { maxWidth: 180 }); y += 10 }
  p.doc.setFontSize(10); p.doc.line(14, Math.max(y + 20, 250), 90, Math.max(y + 20, 250)); p.doc.text(t.signature, 14, Math.max(y + 25, 255))
  return p.doc.output('blob')
}
