import { db, live, recentChantiers } from './db'
import { stopsOf } from './time'

/** A deleted folder stays hidden until hours are logged on that chantier again (or it is created again). */
export async function listChantiers(): Promise<string[]> {
  const sites = await db.sites.toArray()
  const gone = new Map(sites.filter(s => s.deletedAt).map(s => [s.name.toLowerCase(), s.deletedAt!]))
  if (gone.size) for (const e of live(await db.entries.toArray())) for (const x of stopsOf(e)) {
    const k = x.chantier.trim().toLowerCase()
    if (gone.has(k) && e.createdAt > gone.get(k)!) gone.delete(k)
  }
  const names = [...await recentChantiers(200), ...sites.filter(s => !s.deletedAt).map(s => s.name), ...(await db.photos.toArray()).filter(p => !p.deletedAt).map(p => p.chantier)]
  return names.filter((n, i) => !gone.has(n.toLowerCase()) && names.findIndex(m => m.toLowerCase() === n.toLowerCase()) === i)
}
