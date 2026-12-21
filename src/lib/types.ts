export interface TimeEntry {
  id: string            // client-generated UUID (prevents duplicates on sync)
  date: string          // YYYY-MM-DD (local)
  chantier: string
  greenArrival?: string // HH:MM
  greenDeparture?: string
  chantierArrival?: string
  chantierDeparture?: string
  endOfDay?: string
  breakMin: number
  notes: string
  createdAt: number
  updatedAt: number
  deletedAt?: number    // soft delete, needed for sync
}
export type Lang = 'ro' | 'fr'
export type Theme = 'dark' | 'light'

export type ItemKind = 'material' | 'tool' | 'doc'
export type Unit = 'pcs' | 'package'
export interface Item {
  id: string
  kind: ItemKind
  forDate: string        // the working day the item is prepared for
  name: string
  qty?: number           // optional; pieces or packages only
  unit?: Unit
  prepared: boolean
  createdAt: number
  updatedAt: number
  deletedAt?: number
}
export interface Prep { forDate: string; chantier: string; notes: string; updatedAt: number }
export interface ListItem { name: string; qty?: number; unit?: Unit }
export interface SavedList { id: string; kind: ItemKind; name: string; items: ListItem[]; updatedAt: number; deletedAt?: number }

export type Section = 'grid' | 'eps' | 'battery'
export type Verification = 'pending' | 'verified'
/** One manufacturer requirement, for ONE exact model + generation + section, with its official source. */
export interface TechRecord {
  id: string
  manufacturer: string
  model: string
  generation: string
  powerKw?: number
  phases: 1 | 3
  section: Section
  breakerPoles?: number
  breakerRatedA?: number
  breakerCurve?: string
  rcd?: string            // differential protection, as written in the manual (e.g. type / sensitivity, or "not required")
  cable?: string          // cable specification, as written in the manual
  other?: string          // other protection requirements
  sourceDoc: string       // mandatory
  sourcePage: string      // mandatory
  sourceRevision: string  // mandatory
  sourceUrl?: string
  verification: Verification   // manual verification status
  verifiedAt?: number
  notes?: string
  updatedAt: number
  deletedAt?: number
}
