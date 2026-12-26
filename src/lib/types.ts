/** One chantier visit. The first chantier of a day lives in the entry's own fields; further ones are `legs`. */
export interface Leg { chantier: string; arrival?: string; departure?: string }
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
  legs?: Leg[]          // 2nd, 3rd… chantier of the same day (from one straight to the next)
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
  remindAt?: number      // optional one-off notification (ms since epoch) for important items
  createdAt: number
  updatedAt: number
  deletedAt?: number
}
export interface Prep { forDate: string; chantier: string; notes: string; updatedAt: number }
export interface ListItem { name: string; qty?: number; unit?: Unit }
export interface SavedList { id: string; kind: ItemKind; name: string; items: ListItem[]; updatedAt: number; deletedAt?: number }


/** A picture taken on a chantier (stored on the phone, already shrunk). */
export interface Photo { id: string; chantier: string; date: string; data: string; updatedAt: number; deletedAt?: number }
/** Address of a chantier, for navigation. */
export interface Site { name: string; address: string; notes?: string; updatedAt: number; deletedAt?: number }
