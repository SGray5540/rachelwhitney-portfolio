import { describe, expect, it } from 'vitest'

import { accentColours, applyStrength, contrast, hexToOklab, oklabToHex } from '@/lib/color'

describe('brand colour maths', () => {
  it('round-trips colours through OKLab', () => {
    for (const hex of ['#7b1e2b', '#c43a4c', '#0a7c76', '#ffffff', '#000000', '#efdc95']) {
      expect(oklabToHex(hexToOklab(hex))).toBe(hex)
    }
  })

  it('matches the site: oxblood at 55% strength', () => {
    // The values in site/src/styles/global.css (--accent and --accent-on-dark).
    expect(accentColours({ light: '#7b1e2b', dark: '#c43a4c' }, 0.55)).toEqual({
      light: '#663537',
      dark: '#a45b5e',
    })
  })

  it('keeps hue and lightness when toning down', () => {
    const [L1, a1, b1] = hexToOklab('#0a7c76')
    const [L2, a2, b2] = hexToOklab(applyStrength('#0a7c76', 0.5))
    expect(L2).toBeCloseTo(L1, 2)
    expect(Math.atan2(b2, a2)).toBeCloseTo(Math.atan2(b1, a1), 1)
    expect(Math.hypot(a2, b2)).toBeLessThan(Math.hypot(a1, b1))
  })

  it('gives custom colours a lighter partner of the same hue for the dark band', () => {
    const { light, dark } = accentColours('#3b4a7a', 1)
    expect(light).toBe('#3b4a7a')
    expect(hexToOklab(dark)[0]).toBeGreaterThan(hexToOklab(light)[0])
    expect(contrast(dark, '#1d1f23')).toBeGreaterThan(contrast(light, '#1d1f23'))
  })

  it('keeps strength between 0.3 and 1', () => {
    expect(accentColours('#7b1e2b', 5)).toEqual(accentColours('#7b1e2b', 1))
    expect(accentColours('#7b1e2b', 0)).toEqual(accentColours('#7b1e2b', 0.3))
  })
})
