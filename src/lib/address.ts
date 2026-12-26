const URL_RE = /https?:\/\/\S+/

/** Text received from Google Maps "Share" (name, address and a link on separate lines) as one line. */
export function parseShared(text: string): string {
  return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).join(', ').replace(/,\s*(https?:\/\/)/, ' $1')
}

/** What to open for navigation: the shared link if there is one, otherwise a search for the address. */
export function navTarget(address: string, native: boolean): string {
  const link = address.match(URL_RE)?.[0]
  if (link) return link
  const q = encodeURIComponent(address.trim())
  return native ? `geo:0,0?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`
}
