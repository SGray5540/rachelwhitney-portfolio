import type { GlobalConfig } from 'payload'

import { catalog } from '../brand/catalog'
import { anyone, editorsOnly } from '../lib/access'
import {
  type BrandSettings,
  colourOptions,
  CUSTOM,
  defaultLogo,
  type ResolvedBrand,
  resolveAccent,
} from '../lib/brand'
import { HEX } from '../lib/color'

/** Name, contact details, brand and site-wide switches. Edited in one place, used on every page. */
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Site settings',
  admin: { group: 'Settings' },
  // Edits save as drafts; the site only uses what was last published.
  versions: { max: 20, drafts: true },
  access: { read: anyone, update: editorsOnly },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Identity',
          fields: [
            { name: 'name', type: 'text', required: true },
            {
              name: 'role',
              type: 'text',
              required: true,
              admin: { description: 'e.g. Architectural Designer' },
            },
            {
              type: 'row',
              fields: [
                { name: 'degree', type: 'text' },
                { name: 'location', type: 'text' },
              ],
            },
            { name: 'school', type: 'text' },
            {
              name: 'description',
              type: 'textarea',
              required: true,
              admin: { description: 'Shown by Google and in link previews.' },
            },
          ],
        },
        {
          label: 'Contact',
          fields: [
            {
              name: 'email',
              type: 'email',
              required: true,
              admin: {
                description:
                  'Public address shown on the site. Use the domain address (it forwards to your inbox), not a personal one.',
              },
            },
            {
              name: 'linkedin',
              label: 'LinkedIn URL',
              type: 'text',
              validate: (value: unknown) =>
                !value ||
                /^https:\/\/(www\.)?linkedin\.com\//.test(String(value)) ||
                'Must be a linkedin.com link',
            },
            {
              name: 'resumePdf',
              label: 'Résumé PDF',
              type: 'upload',
              relationTo: 'media',
              admin: {
                description:
                  'Optional download on the Résumé page. Export it without your phone number.',
              },
            },
          ],
        },
        {
          label: 'Brand',
          description:
            'Your logo and accent colour. Used in the header and footer, for highlights across the site, the browser tab icon and link previews.',
          fields: [
            {
              name: 'brandPreview',
              type: 'ui',
              admin: { components: { Field: '/components/BrandPreview#BrandPreview' } },
            },
            {
              name: 'logo',
              type: 'relationship',
              relationTo: 'logos',
              admin: {
                description: `Pick from the Logos list, or add your own there. Empty = the default (${defaultLogo().name}).`,
              },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'colour',
                  label: 'Accent colour',
                  type: 'select',
                  required: true,
                  defaultValue: catalog.defaults.colour,
                  options: colourOptions,
                  admin: { width: '50%' },
                },
                {
                  name: 'customColour',
                  label: 'Custom colour',
                  type: 'text',
                  validate: (
                    value: unknown,
                    { siblingData }: { siblingData: { colour?: string } },
                  ) => {
                    if (siblingData?.colour !== CUSTOM) return true
                    return (
                      (typeof value === 'string' && HEX.test(value)) ||
                      'Use a hex colour like #3b4a7a'
                    )
                  },
                  admin: {
                    width: '50%',
                    condition: (_, siblingData) => siblingData?.colour === CUSTOM,
                    placeholder: '#3b4a7a',
                    description:
                      'A hex code. A lighter partner for the charcoal band is worked out automatically.',
                  },
                },
              ],
            },
            {
              name: 'strength',
              label: 'Colour strength',
              type: 'number',
              required: true,
              min: 0.3,
              max: 1,
              defaultValue: catalog.defaults.strength,
              admin: {
                step: 0.05,
                description:
                  'From 0.3 (soft, greyer) to 1 (the colour at full strength). Hue and lightness stay the same.',
              },
            },
            {
              // Computed on every read, never stored: the logo and the two final accent colours,
              // with fallbacks applied. This is the one value the site build needs.
              name: 'brand',
              type: 'json',
              virtual: true,
              admin: { hidden: true },
              typescriptSchema: [
                () => ({
                  type: 'object',
                  additionalProperties: false,
                  required: ['logo', 'accent', 'colour', 'strength'],
                  properties: {
                    logo: {
                      type: 'object',
                      additionalProperties: false,
                      required: ['slug', 'name', 'svg'],
                      properties: {
                        slug: { type: 'string' },
                        name: { type: 'string' },
                        svg: { type: 'string' },
                      },
                    },
                    accent: {
                      type: 'object',
                      additionalProperties: false,
                      required: ['light', 'dark'],
                      properties: { light: { type: 'string' }, dark: { type: 'string' } },
                    },
                    colour: { type: 'string' },
                    strength: { type: 'number' },
                  },
                }),
              ],
              hooks: {
                afterRead: [
                  async ({ data, req }): Promise<ResolvedBrand> => {
                    const settings = (data ?? {}) as BrandSettings & {
                      logo?: number | { id: number } | null
                    }
                    let logo = defaultLogo()
                    const id =
                      typeof settings.logo === 'object' && settings.logo
                        ? settings.logo.id
                        : settings.logo
                    if (id) {
                      const doc = await req.payload
                        .findByID({
                          collection: 'logos',
                          id,
                          depth: 0,
                          req,
                          overrideAccess: true,
                          disableErrors: true,
                        })
                        .catch(() => null)
                      if (doc?.svg)
                        logo = { slug: doc.slug ?? String(doc.id), name: doc.name, svg: doc.svg }
                    }
                    return { logo, ...resolveAccent(settings) }
                  },
                ],
              },
            },
          ],
        },
        {
          label: 'Site',
          fields: [
            {
              name: 'showArt',
              label: 'Show the Art page',
              type: 'checkbox',
              defaultValue: false,
              admin: {
                description:
                  'Off: the Art page is a private draft (visible in previews, not on the live site). Turn on when it’s ready.',
              },
            },
            {
              name: 'indexable',
              label: 'Let search engines list the site',
              type: 'checkbox',
              defaultValue: false,
              admin: { description: 'Leave off while the site is a preview; turn on at launch.' },
            },
          ],
        },
      ],
    },
  ],
}
