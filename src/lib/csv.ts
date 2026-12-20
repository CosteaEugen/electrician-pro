import type { TimeEntry } from './types'
import { calc, fmtDur } from './time'

const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
export function entriesToCsv(list: TimeEntry[]): string {
  const head = ['Date', 'Chantier', 'Green in', 'Green out', 'Chantier in', 'Chantier out', 'End of day', 'Break (min)',
    'Depot', 'Travel', 'Chantier time', 'Return', 'Total', 'Total (min)', 'Notes']
  const rows = list.map(e => {
    const c = calc(e)
    return [e.date, e.chantier, e.greenArrival ?? '', e.greenDeparture ?? '', e.chantierArrival ?? '', e.chantierDeparture ?? '',
      e.endOfDay ?? '', e.breakMin, fmtDur(c.depot), fmtDur(c.travel), fmtDur(c.chantier), fmtDur(c.returnTravel), fmtDur(c.total), c.total, e.notes]
  })
  // ';' separator + BOM: opens correctly in Belgian-locale Excel
  return '\ufeff' + [head, ...rows].map(r => r.map(esc).join(';')).join('\r\n')
}
export function downloadFile(name: string, content: string, mime = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const a = document.createElement('a'); a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url)
}
