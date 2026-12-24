/**
 * Brand colour maths, matching the logo catalog page and brand/README.md.
 *
 * Colours are converted to OKLab, a colour space where "lightness" and "colourfulness"
 * match how people perceive them. Toning a colour down scales only its chroma (how
 * colourful it is), so hue and lightness stay put: a toned-down oxblood is a greyer
 * oxblood, not a browner or lighter one.
 */

export const HEX = /^#[0-9a-fA-F]{6}$/

type Lab = [number, number, number]

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

const channels = (hex: string) =>
  [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255))

export function hexToOklab(hex: string): Lab {
  const [r, g, b] = channels(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

export function oklabToHex([L, A, B]: Lab): string {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return (
    '#' +
    rgb
      .map((v) => Math.round(Math.min(1, Math.max(0, toGamma(Math.max(0, v)))) * 255))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  )
}

/** Tone a colour down: strength 1 = as listed, 0.3 = very muted. Hue and lightness don't change. */
export function applyStrength(hex: string, strength: number): string {
  const [L, A, B] = hexToOklab(hex)
  return oklabToHex([L, A * strength, B * strength])
}

/** A partner for dark backgrounds: same hue, lifted lightness (used for custom colours). */
export function liftForDark(hex: string): string {
  const [L, A, B] = hexToOklab(hex)
  return oklabToHex([L < 0.72 ? Math.min(0.86, L + 0.25) : L, A, B])
}

/** WCAG relative luminance (0 = black, 1 = white). */
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

export type BrandColour = { light: string; dark: string }

/**
 * The two accent colours the site uses: one for light backgrounds and one for the
 * charcoal header and footer band.
 *
 * - A palette colour already has a hand-picked dark partner; both are toned by `strength`.
 * - A custom colour gets its dark partner by lifting its lightness.
 */
export function accentColours(base: BrandColour | string, strength: number): BrandColour {
  const s = Math.min(1, Math.max(0.3, strength))
  const { light, dark } = typeof base === 'string' ? { light: base, dark: liftForDark(base) } : base
  return { light: applyStrength(light, s), dark: applyStrength(dark, s) }
}
