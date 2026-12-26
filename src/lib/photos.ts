import { db, uuid } from './db'
import { fmtDate } from './time'
import type { Photo } from './types'

/** Shrinks a camera picture so hundreds fit on the phone and in the backup file. */
async function shrink(file: Blob, max = 1280): Promise<string> {
  const img = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.72)
}
export async function addPhoto(chantier: string, file: Blob) {
  await db.photos.put({ id: uuid(), chantier, date: fmtDate(new Date()), data: await shrink(file), updatedAt: Date.now() })
}
// the picture itself is dropped on delete; the empty record stays so a restore does not bring it back
export const deletePhoto = (id: string) => db.photos.update(id, { data: '', deletedAt: Date.now(), updatedAt: Date.now() })
export const photosOf = async (chantier: string): Promise<Photo[]> =>
  (await db.photos.where('chantier').equals(chantier).toArray()).filter(p => !p.deletedAt).sort((a, b) => a.updatedAt - b.updatedAt)
