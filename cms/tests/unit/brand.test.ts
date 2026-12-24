import { describe, expect, it } from 'vitest'

import { catalog } from '@/brand/catalog'
import { defaultLogo, resolveAccent } from '@/lib/brand'

describe('brand settings → what the site uses', () => {
  it('uses the defaults when nothing is chosen yet (matching the live site)', () => {
    expect(resolveAccent({})).toEqual({
      accent: { light: '#663537', dark: '#a45b5e' },
      colour: 'oxblood',
      strength: 0.55,
    })
    expect(defaultLogo().slug).toBe(catalog.defaults.logo)
  })

  it('uses a palette colour with its own dark partner', () => {
    const sage = catalog.colours.find((c) => c.slug === 'sage')!
    expect(resolveAccent({ colour: 'sage', strength: 1 }).accent).toEqual({
      light: sage.light,
      dark: sage.dark,
    })
  })

  it('uses a custom colour when it is a valid hex code', () => {
    expect(resolveAccent({ colour: 'custom', customColour: '#3B4A7A', strength: 1 })).toMatchObject(
      {
        colour: 'custom',
        accent: { light: '#3b4a7a' },
      },
    )
  })

  it('falls back to the default colour when "custom" has no valid hex', () => {
    expect(resolveAccent({ colour: 'custom', customColour: 'blue' }).colour).toBe('oxblood')
    expect(resolveAccent({ colour: 'no-such-colour' }).colour).toBe('oxblood')
  })

  it('every catalog logo has the default colour hooks the site relies on', () => {
    expect(defaultLogo().svg).toContain('var(--logo-accent')
    expect(defaultLogo().svg).toContain('currentColor')
  })
})
