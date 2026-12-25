import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'

const native = () => Capacitor.isNativePlatform()

/** Short vibration on every button / checkbox press (Android app only). */
export function startHaptics(): () => void {
  if (!native()) return () => {}
  const on = (e: Event) => {
    const el = e.target as HTMLElement | null
    if (!el?.closest) return
    const hit = el.closest('button, [role="button"], input[type="checkbox"], input[type="radio"], label.btn-ghost, a.card')
    if (!hit || (hit as HTMLButtonElement).disabled) return
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {})
  }
  document.addEventListener('click', on, true)
  return () => document.removeEventListener('click', on, true)
}

/** Status/navigation bar icons follow the in-app theme. */
export function syncSystemBars(theme: 'dark' | 'light') {
  if (!native()) return
  void SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
}

export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev'
