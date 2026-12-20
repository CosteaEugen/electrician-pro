import type { Dict } from './lib/i18n'
export interface NavItem { path: string; key: keyof Dict & `nav_${string}`; icon: string; stage?: number }
export const NAV: NavItem[] = [
  { path: '/', key: 'nav_dashboard', icon: '▦' },
  { path: '/time', key: 'nav_time', icon: '⏱' },
  { path: '/materials', key: 'nav_materials', icon: '▣', stage: 3 },
  { path: '/tools', key: 'nav_tools', icon: '🔧', stage: 3 },
  { path: '/tomorrow', key: 'nav_tomorrow', icon: '☑', stage: 3 },
  { path: '/calc', key: 'nav_calc', icon: '⚡', stage: 5 },
  { path: '/history', key: 'nav_history', icon: '▤' },
  { path: '/settings', key: 'nav_settings', icon: '⚙' },
]
