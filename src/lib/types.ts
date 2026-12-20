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
