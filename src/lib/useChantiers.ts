import { useLiveQuery } from 'dexie-react-hooks'
import { db, recentChantiers } from './db'

/** Every chantier known from hours, photos or saved addresses. */
export function useChantiers(): string[] {
  return useLiveQuery(async () => {
    const names = [...await recentChantiers(200), ...(await db.sites.toArray()).map(s => s.name), ...(await db.photos.toArray()).filter(p => !p.deletedAt).map(p => p.chantier)]
    return names.filter((n, i) => names.findIndex(m => m.toLowerCase() === n.toLowerCase()) === i)
  }) ?? []
}
