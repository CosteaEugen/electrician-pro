import type { Section, TechRecord } from './types'

export const MANUFACTURERS = ['SolaX', 'Sungrow', 'SMA', 'Huawei', 'GoodWe', 'Sigenergy', 'Alfen'] as const

const norm = (s: string) => s.toLowerCase().replace(/[\s_]+/g, '').trim()
export interface Selection {
  manufacturer: string; model: string; generation: string
  powerKw?: number; phases: 1 | 3; eps: boolean; battery: boolean
}
export type Field = 'breakerPoles' | 'breakerRatedA' | 'breakerCurve' | 'rcd' | 'cable' | 'other'
export const REQUIRED_FIELDS: Field[] = ['breakerPoles', 'breakerRatedA', 'rcd', 'cable']
export const ALL_FIELDS: Field[] = ['breakerPoles', 'breakerRatedA', 'breakerCurve', 'rcd', 'cable', 'other']

export type SectionResult =
  | { status: 'ok'; section: Section; record: TechRecord; missing: Field[] }
  | { status: 'insufficient'; section: Section; reason: 'noModel' | 'noGeneration' | 'noRecord' | 'ambiguous'; candidates: TechRecord[] }

export const isFilled = (r: TechRecord, f: Field) => r[f] !== undefined && r[f] !== null && String(r[f]).trim() !== ''

/**
 * Looks up the manufacturer requirement for one section. It NEVER derives a value from inverter power:
 * the exact model AND generation must match a record that carries its own source (doc, page, revision).
 */
export function lookup(records: TechRecord[], sel: Selection, section: Section): SectionResult {
  if (!norm(sel.model)) return { status: 'insufficient', section, reason: 'noModel', candidates: [] }
  if (!norm(sel.generation)) return { status: 'insufficient', section, reason: 'noGeneration', candidates: [] }
  let c = records.filter(r => !r.deletedAt && r.section === section && norm(r.manufacturer) === norm(sel.manufacturer)
    && norm(r.model) === norm(sel.model) && norm(r.generation) === norm(sel.generation) && r.phases === sel.phases)
  if (sel.powerKw !== undefined) c = c.filter(r => r.powerKw === undefined || r.powerKw === sel.powerKw)
  if (c.length === 0) return { status: 'insufficient', section, reason: 'noRecord', candidates: [] }
  if (c.length > 1) return { status: 'insufficient', section, reason: 'ambiguous', candidates: c }
  const record = c[0]
  return { status: 'ok', section, record, missing: REQUIRED_FIELDS.filter(f => !isFilled(record, f)) }
}

export const sectionsFor = (sel: Selection): Section[] => ['grid', ...(sel.eps ? ['eps' as const] : []), ...(sel.battery ? ['battery' as const] : [])]

/** Returns an error key or null. Source doc, page and revision are mandatory, and at least one value is needed. */
export function validateRecord(r: Partial<TechRecord>): string | null {
  if (!r.manufacturer || !(MANUFACTURERS as readonly string[]).includes(r.manufacturer)) return 'recErrManufacturer'
  if (!r.model?.trim() || !r.generation?.trim()) return 'recErrModel'
  if (r.phases !== 1 && r.phases !== 3) return 'recErrPhases'
  if (!r.section) return 'recErrSection'
  if (!r.sourceDoc?.trim() || !r.sourcePage?.trim() || !r.sourceRevision?.trim()) return 'recErrSource'
  if (r.breakerPoles !== undefined && (!Number.isInteger(r.breakerPoles) || r.breakerPoles < 1 || r.breakerPoles > 4)) return 'recErrPoles'
  if (r.breakerRatedA !== undefined && !(r.breakerRatedA > 0)) return 'recErrRated'
  if (!ALL_FIELDS.some(f => isFilled(r as TechRecord, f))) return 'recErrNoValue'
  return null
}

/** The design chosen by the installer vs the manufacturer value: differences are flagged, never silently accepted. */
export function compareDesign(record: TechRecord, design: { poles?: number; ratedA?: number }) {
  const diffs: ('poles' | 'ratedA')[] = []
  if (design.poles !== undefined && record.breakerPoles !== undefined && design.poles !== record.breakerPoles) diffs.push('poles')
  if (design.ratedA !== undefined && record.breakerRatedA !== undefined && design.ratedA !== record.breakerRatedA) diffs.push('ratedA')
  return diffs
}
