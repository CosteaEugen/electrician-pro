import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { db, entriesBetween } from './db'
import { chantierDetail } from './reportData'
import type { Dict } from './i18n'

export const folderName = (n: string) => n.replace(/[^\p{L}\p{N} ._-]/gu, '_').replace(/^\.+/, '_').trim() || 'chantier'
export const folderPath = (n: string) => `ElectricianPro/${folderName(n)}`
export const hasFolders = () => Capacitor.isNativePlatform()
const dir = Directory.Documents

/** Writes a chantier's folder in the phone's Documents: info text, every photo, and removes photos deleted in the app. */
export async function syncFolder(name: string, t: Dict): Promise<void> {
  if (!hasFolders() || !name) return
  const base = folderPath(name)
  await Filesystem.mkdir({ path: base, directory: dir, recursive: true }).catch(() => { /* already there */ })
  const site = await db.sites.get(name)
  const hours = chantierDetail(await entriesBetween('0000-00-00', '9999-99-99'), name, t)
  const info = [`${t.chantierName}: ${name}`, `${t.address}: ${site?.address ?? ''}`, '', `${t.notes}:`, site?.notes ?? '', '',
    hours.head.join(' | '), ...hours.rows.map(r => r.join(' | ')), hours.foot?.join(' | ') ?? ''].join('\n')
  await Filesystem.writeFile({ path: `${base}/informatii.txt`, data: info, directory: dir, encoding: Encoding.UTF8 })
  const there = new Set((await Filesystem.readdir({ path: base, directory: dir })).files.map(f => f.name))
  for (const p of await db.photos.where('chantier').equals(name).toArray()) {
    const file = `foto_${p.id.slice(0, 8)}.jpg`
    if (p.deletedAt) { if (there.has(file)) await Filesystem.deleteFile({ path: `${base}/${file}`, directory: dir }) }
    else if (!there.has(file)) await Filesystem.writeFile({ path: `${base}/${file}`, data: p.data.split(',')[1], directory: dir })
  }
}

/** Removes the chantier's folder from the app (address, notes, photos) and from the phone. The hours stay. */
export async function deleteFolder(name: string): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.sites, db.photos, async () => {
    await db.photos.where('chantier').equals(name).modify({ data: '', deletedAt: now, updatedAt: now })
    await db.sites.put({ name, address: '', notes: '', updatedAt: now, deletedAt: now })
  })
  if (!hasFolders()) return
  const path = folderPath(name)
  const exists = await Filesystem.stat({ path, directory: dir }).then(() => true, () => false)
  if (exists) await Filesystem.rmdir({ path, directory: dir, recursive: true })
}

export async function saveInFolder(name: string, file: string, blob: Blob) {
  if (!hasFolders()) return
  const data = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob) })
  await Filesystem.writeFile({ path: `${folderPath(name)}/${file}`, data, directory: dir, recursive: true })
}
