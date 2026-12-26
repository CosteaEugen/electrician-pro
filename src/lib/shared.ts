import { Capacitor, registerPlugin } from '@capacitor/core'

const Native = registerPlugin<{ takeShared(): Promise<{ text: string }> }>('ItemsWidget')
/** Text another app (Google Maps) shared with us, once. Empty when there is none. */
export async function takeShared(): Promise<string> {
  if (!Capacitor.isNativePlatform()) return ''
  try { return (await Native.takeShared()).text ?? '' } catch { return '' }
}
