import type { Dict } from './i18n'
import { ascii, dayLabel, stopsTable, type Cell, type Table } from './reportData'
import { fmtDur, calc, chantierNames, parseDate, isoWeek, weekStart, lastStop } from './time'
import type { Item, Prep, TimeEntry } from './types'
import fontUrl from '../assets/DejaVuSans.ttf?url'

// Heavy libraries are imported on demand so the app starts fast.
async function newPdf(landscape: boolean) {
  const [{ jsPDF }, autoTable] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' })
  // Unicode font: standard PDF fonts cannot print ă ș ț
  const buf = await (await fetch(fontUrl)).arrayBuffer()
  let bin = ''; const u8 = new Uint8Array(buf); for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000))
  // everything printed is plain ASCII (same as the Excel/CSV exports)
  const text = doc.text.bind(doc)
  doc.text = ((s: string | string[], ...rest: unknown[]) => (text as (...a: unknown[]) => unknown)(Array.isArray(s) ? s.map(ascii) : ascii(String(s)), ...rest)) as typeof doc.text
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
function addTable(p: Pdf, tb: Table, y: number, fs = 10) {
  const small = tb.head.length <= 4 // few columns: size to content instead of stretching across the page
  p.table(p.doc, { startY: y, head: [tb.head.map(ascii)], body: tb.rows.map(r => r.map(v => ascii(String(v)))), foot: tb.foot ? [tb.foot.map(v => ascii(String(v)))] : undefined, theme: 'grid',
    tableWidth: small ? 'wrap' : 'auto', showFoot: 'lastPage',
    styles: { font: 'DejaVu', fontSize: fs, cellPadding: 2.2, lineColor: [203, 213, 225], lineWidth: 0.2, textColor: [15, 23, 42], valign: 'middle' },
    headStyles: { fillColor: [15, 23, 42], textColor: [245, 184, 0], font: 'DejaVu', fontStyle: 'normal', halign: 'center', valign: 'middle' },
    footStyles: { fillColor: [254, 243, 199], textColor: [15, 23, 42], font: 'DejaVu', fontStyle: 'normal' },
    alternateRowStyles: { fillColor: [241, 245, 249] }, margin: { left: 14, right: 14, bottom: 14 } })
  return lastY(p) + 8
}
function pageNumbers(p: Pdf, t: Dict) {
  const n = p.doc.getNumberOfPages(); const w = p.doc.internal.pageSize.getWidth(); const h = p.doc.internal.pageSize.getHeight()
  for (let i = 1; i <= n; i++) { p.doc.setPage(i); p.doc.setFontSize(8); p.doc.setTextColor(100); p.doc.text(`${t.appName}  ·  ${i} / ${n}`, w - 14, h - 7, { align: 'right' }); p.doc.setTextColor(0) }
}
export async function tablesToPdf(title: string, sub: string, tables: { title?: string; table: Table }[], t: Dict, landscape = true): Promise<Blob> {
  const p = await newPdf(landscape); let y = head(p, title, sub, t)
  const limit = p.doc.internal.pageSize.getHeight() - 35
  for (const x of tables) {
    if (x.title) { if (y > limit) { p.doc.addPage(); y = 16 } p.doc.setFontSize(12); p.doc.text(x.title, 14, y); y += 3 }
    y = addTable(p, x.table, y)
    if (y > limit) { p.doc.addPage(); y = 16 }
  }
  pageNumbers(p, t)
  return p.doc.output('blob')
}

const isTime = (v: Cell) => typeof v === 'string' && /^\d{1,2}:\d{2}$/.test(v)
const isDur = (v: Cell) => typeof v === 'string' && /^\d+h\d{2}$/.test(v)
export async function tablesToXlsx(sheets: { name: string; table: Table }[]): Promise<Blob> {
  const { default: write } = await import('write-excel-file/universal-single-thread')
  const line = { borderColor: '#CBD5E1', borderStyle: 'thin' as const }
  const head = { fontWeight: 'bold' as const, textColor: '#F5B800', backgroundColor: '#0F172A', align: 'center' as const, alignVertical: 'center' as const, wrap: true, ...line }
  const cell = (v: Cell, foot: boolean, zebra: boolean) => {
    const st = { ...line, alignVertical: 'center' as const, ...(foot ? { fontWeight: 'bold' as const, backgroundColor: '#FEF3C7' } : zebra ? { backgroundColor: '#F1F5F9' } : {}),
      ...(typeof v === 'number' || isTime(v) || isDur(v) ? { align: 'center' as const } : { align: 'left' as const, wrap: true }) }
    if (typeof v === 'number') return { type: Number, value: v, ...(Number.isInteger(v) ? {} : { format: '0.00' }), ...st }
    return { type: String, value: ascii(String(v)), ...st }
  }
  const data = sheets.map(s => {
    const all = [s.table.head, ...s.table.rows, ...(s.table.foot ? [s.table.foot] : [])]
    // column width = longest content (+ padding), so nothing is cut off or shown as ####
    const columns = s.table.head.map((_h, c) => ({ width: Math.min(40, Math.max(11, ...all.map((r, i) => (i === 0 ? Math.ceil(String(r[c]).length / 2) : String(r[c] ?? '').length)) .map(n => n + 3))) }))
    return {
      sheet: ascii(s.name).slice(0, 31).replace(/[\\/?*[\]:]/g, ' '), columns,
      data: [s.table.head.map(h => ({ type: String, value: ascii(h), ...head, height: 34 })),
        ...s.table.rows.map((r, i) => r.map(v => cell(v, false, i % 2 === 1))), ...(s.table.foot ? [s.table.foot.map(v => cell(v, true, false))] : [])],
      stickyRowsCount: 1, orientation: 'landscape' as const,
    }
  })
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
    p.doc.setFontSize(11); p.doc.text(`${t.chantier}: ${chantierNames(e) || '—'}`, 14, y); y += 2
    const multi = Boolean(e.legs?.length)
    y = addTable(p, { head: [t.greenArrival, t.greenDeparture, ...(multi ? [] : [t.chantierArrival, t.chantierDeparture]), t.endOfDay, t.breakMin],
      rows: [[e.greenArrival ?? '–', e.greenDeparture ?? '–', ...(multi ? [] : [e.chantierArrival ?? '–', e.chantierDeparture ?? '–']), e.endOfDay ?? '–', e.breakMin]] }, y + 1, 9)
    const st = stopsTable([e], t)
    if (st) y = addTable(p, st, y - 3, 9)
    y = addTable(p, { head: [t.depot, t.travel, t.atChantier, ...(c.between ? [t.travelBetween] : []), t.returnTravel, t.total],
      rows: [[fmtDur(c.depot), fmtDur(c.travel), fmtDur(c.chantier), ...(c.between ? [fmtDur(c.between)] : []), fmtDur(c.returnTravel), fmtDur(c.total)]] }, y - 3, 9)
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
  pageNumbers(p, t)
  return p.doc.output('blob')
}

/** One-page-per-month timesheet ("fisa de pontaj"): summary boxes, grouped headers, a subtotal after every week, signature lines. */
export async function timesheetPdf(list: TimeEntry[], label: string, t: Dict, opts: { overtimeMin?: number } = {}): Promise<Blob> {
  const p = await newPdf(true); const { doc } = p
  const W = doc.internal.pageSize.getWidth()
  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
  const total = sorted.reduce((s, e) => s + calc(e).total, 0)
  const days = new Set(sorted.map(e => e.date)).size
  // header band
  doc.setFillColor(15, 23, 42); doc.rect(0, 0, W, 24, 'F')
  doc.setTextColor(245, 184, 0); doc.setFontSize(18); doc.text(t.timesheetTitle, 14, 12)
  doc.setTextColor(255); doc.setFontSize(11); doc.text(label.charAt(0).toUpperCase() + label.slice(1), 14, 19)
  doc.setFontSize(8); doc.setTextColor(203, 213, 225); doc.text(`${t.appName}  ·  ${t.generatedOn} ${new Date().toLocaleString(t.locale)}`, W - 14, 19, { align: 'right' }); doc.setTextColor(0)
  // summary boxes
  const boxes: [string, string][] = [[t.total, fmtDur(total)], [t.daysWorked, String(days)], [t.avgPerDay, fmtDur(days ? Math.round(total / days) : 0)]]
  if (opts.overtimeMin) boxes.push([t.overtime, fmtDur(opts.overtimeMin)])
  const bw = 44, gap = 4
  boxes.forEach(([k, v], i) => {
    const x = 14 + i * (bw + gap)
    doc.setFillColor(254, 243, 199); doc.setDrawColor(245, 184, 0); doc.roundedRect(x, 29, bw, 17, 2, 2, 'FD')
    doc.setFontSize(8); doc.setTextColor(71, 85, 105); doc.text(k, x + 3, 34.5)
    doc.setFontSize(14); doc.setTextColor(15, 23, 42); doc.text(v, x + 3, 42)
  })
  doc.setTextColor(0)
  // table with grouped header and week subtotals
  const C = (content: string, extra: Record<string, unknown> = {}) => ({ content: ascii(content), ...extra })
  const h1 = [C(t.date, { rowSpan: 2 }), C(t.chantier, { rowSpan: 2 }), C(t.greenGroup, { colSpan: 2 }), C(t.siteGroup, { colSpan: 2 }), C(t.endOfDay, { rowSpan: 2 }), C(t.breakShort, { rowSpan: 2 }), C(t.total, { rowSpan: 2 })]
  const h2 = [t.arrivalShort, t.departureShort, t.arrivalShort, t.departureShort].map(s => C(s))
  type Row = (string | { content: string; colSpan?: number; styles?: Record<string, unknown> })[]
  const body: Row[] = []
  let wk = '', wkMin = 0, wkDays = 0
  const flush = () => { if (!wk) return; body.push([{ content: ascii(`${t.week} ${isoWeek(wk)}  (${wkDays} ${t.days})`), colSpan: 8, styles: { halign: 'right', fillColor: [226, 232, 240] } }, { content: fmtDur(wkMin), styles: { halign: 'center', fillColor: [226, 232, 240] } }]); wkMin = 0; wkDays = 0 }
  for (const e of sorted) {
    const ws = weekStart(e.date); if (ws !== wk) { flush(); wk = ws }
    const c = calc(e); wkMin += c.total; wkDays++
    body.push([dayLabel(e.date, t), chantierNames(e), e.greenArrival ?? '', e.greenDeparture ?? '', e.chantierArrival ?? '', lastStop(e).departure ?? '', e.endOfDay ?? '', e.breakMin ? `${e.breakMin}` : '0', { content: fmtDur(c.total), styles: { fillColor: [254, 243, 199] } }].slice(0, 9) as Row)
  }
  flush()
  body.push([{ content: ascii(`${t.total} ${label}`), colSpan: 8, styles: { halign: 'right', fillColor: [15, 23, 42], textColor: [245, 184, 0] } }, { content: fmtDur(total), styles: { halign: 'center', fillColor: [15, 23, 42], textColor: [245, 184, 0] } }])
  p.table(doc, { startY: 52, head: [h1, h2] as never, body: body.map(r => r.map(c => typeof c === 'string' ? ascii(c) : c)) as never, theme: 'grid',
    styles: { font: 'DejaVu', fontSize: 9.5, cellPadding: 2.2, lineColor: [203, 213, 225], lineWidth: 0.2, textColor: [15, 23, 42], valign: 'middle', halign: 'center' },
    headStyles: { fillColor: [15, 23, 42], textColor: [245, 184, 0], font: 'DejaVu', fontStyle: 'normal', halign: 'center' },
    columnStyles: { 0: { halign: 'left', cellWidth: 34 }, 1: { halign: 'left' } }, margin: { left: 14, right: 14, bottom: 30 }, rowPageBreak: 'avoid' })
  // signatures on the last page
  let y = lastY(p) + 18; const H = doc.internal.pageSize.getHeight()
  if (y > H - 22) { doc.addPage(); y = 40 }
  doc.setDrawColor(100); doc.setLineWidth(0.3)
  doc.line(14, y, 84, y); doc.line(W - 84, y, W - 14, y)
  doc.setFontSize(9); doc.text(t.signEmployee, 14, y + 5); doc.text(t.signManager, W - 84, y + 5)
  // multiple chantiers on one day: extra detail page
  const st = stopsTable(sorted, t)
  if (st) { doc.addPage(); doc.setFontSize(13); doc.text(t.legsTitle, 14, 18); addTable(p, st, 22) }
  pageNumbers(p, t)
  return doc.output('blob')
}

/** Report to hand to a client: hours on the chantier, description of the work, photos and the client's signature. */
export async function clientReportPdf(o: { chantier: string; client: string; address: string; work: string; table: Table; photos: string[]; signature?: string; estimate?: string }, t: Dict): Promise<Blob> {
  const p = await newPdf(false); const { doc } = p
  const H = doc.internal.pageSize.getHeight()
  let y = head(p, `${t.clientReport} - ${o.chantier}`, [o.client, o.address].filter(Boolean).join(' · '), t)
  y = addTable(p, o.table, y, 9)
  const room = (need: number) => { if (y + need > H - 16) { doc.addPage(); y = 18 } }
  if (o.work.trim()) {
    const lines = doc.splitTextToSize(ascii(o.work.trim()), 180) as string[]
    room(14); doc.setFontSize(12); doc.text(t.workDone, 14, y); y += 6; doc.setFontSize(10)
    for (const line of lines) { room(6); doc.text(line, 14, y); y += 5 }
    y += 4
  }
  if (o.estimate) { room(14); doc.setFontSize(11); doc.text(`${t.estimate}: ${o.estimate}`, 14, y); y += 5; doc.setFontSize(8); doc.text(t.notInvoice, 14, y); y += 8 }
  let x = 14
  for (const data of o.photos) {
    const im = doc.getImageProperties(data); const k = Math.min(88 / im.width, 66 / im.height); const w = im.width * k, h = im.height * k
    if (y + 66 > H - 16) { doc.addPage(); y = 18; x = 14 }
    doc.addImage(data, 'JPEG', x, y, w, h)
    if (x > 14) { x = 14; y += 70 } else x = 108
  }
  if (x > 14) y += 70
  room(34); doc.setFontSize(9); doc.text(t.clientSignature, 14, y + 5)
  if (o.signature) doc.addImage(o.signature, 'PNG', 14, y + 7, 60, 22)
  doc.setDrawColor(100); doc.line(14, y + 30, 84, y + 30)
  pageNumbers(p, t)
  return doc.output('blob')
}
