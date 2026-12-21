import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export interface CloudConfig { url: string; key: string }
const CFG = 'ep.supabase'

export const getConfig = (): CloudConfig | null => {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (url && key) return { url, key }
  try { const c = JSON.parse(localStorage.getItem(CFG) || 'null'); if (c?.url && c?.key) return c } catch { /* ignore */ }
  return null
}
export const setConfig = (c: CloudConfig | null) => {
  try { c ? localStorage.setItem(CFG, JSON.stringify(c)) : localStorage.removeItem(CFG) } catch { /* ignore */ }
  client = null
}
let client: SupabaseClient | null = null
export function getClient(): SupabaseClient | null {
  if (client) return client
  const c = getConfig(); if (!c) return null
  client = createClient(c.url.trim(), c.key.trim(), { auth: { persistSession: true, autoRefreshToken: true } })
  return client
}
