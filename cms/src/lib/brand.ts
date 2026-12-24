import { catalog } from '../brand/catalog'
import { accentColours, HEX, type BrandColour } from './color'

/**
 * Turns the Brand settings into what the site actually uses: one logo and two accent colours.
 *
 * Every step has a fallback, so a half-finished choice never breaks the site build:
 * no logo picked → the default logo; "custom" colour without a valid hex → the default colour;
 * strength missing → the default strength.
 */

export const CUSTOM = 'custom'

export type BrandSettings = {
  colour?: string | null
  customColour?: string | null
  strength?: number | null
}

export type ResolvedBrand = {
  logo: { slug: string; name: string; svg: string }
  accent: BrandColour
  /** For the record: what was resolved, after fallbacks. */
  colour: string
  strength: number
}

export const defaultLogo = () => {
  const logo = catalog.logos.find((l) => l.slug === catalog.defaults.logo)
  if (!logo) throw new Error(`Default logo "${catalog.defaults.logo}" is missing from the catalog`)
  return { slug: logo.slug, name: logo.name, svg: logo.svg }
}

export function resolveAccent(
  settings: BrandSettings,
): Pick<ResolvedBrand, 'accent' | 'colour' | 'strength'> {
  const strength =
    typeof settings.strength === 'number' ? settings.strength : catalog.defaults.strength
  const custom =
    settings.colour === CUSTOM && settings.customColour && HEX.test(settings.customColour)
  if (custom) {
    return {
      accent: accentColours(settings.customColour!.toLowerCase(), strength),
      colour: CUSTOM,
      strength,
    }
  }
  const colour =
    catalog.colours.find((c) => c.slug === settings.colour) ??
    catalog.colours.find((c) => c.slug === catalog.defaults.colour)!
  return { accent: accentColours(colour, strength), colour: colour.slug, strength }
}

export const colourOptions = [
  ...catalog.colours.map((c) => ({ label: c.name, value: c.slug })),
  { label: 'Custom (any colour)', value: CUSTOM },
]
