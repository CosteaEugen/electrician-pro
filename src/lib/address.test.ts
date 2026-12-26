import { describe, it, expect } from 'vitest'
import { navTarget, parseShared } from './address'

describe('addresses', () => {
  it('turns a Google Maps share into one line and navigates to its link', () => {
    const a = parseShared('Brico Plan-it\nRue X 1, 6000 Charleroi\nhttps://maps.app.goo.gl/abc123\n')
    expect(a).toBe('Brico Plan-it, Rue X 1, 6000 Charleroi https://maps.app.goo.gl/abc123')
    expect(navTarget(a, true)).toBe('https://maps.app.goo.gl/abc123')
  })
  it('searches a typed address', () => {
    expect(navTarget('Rue X 1', true)).toBe('geo:0,0?q=Rue%20X%201')
    expect(navTarget('Rue X 1', false)).toContain('query=Rue%20X%201')
  })
})
