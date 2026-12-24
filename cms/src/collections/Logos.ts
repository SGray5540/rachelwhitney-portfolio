import type { CollectionConfig } from 'payload'

import { slugField } from '../fields/slug'
import { anyone, editorsOnly } from '../lib/access'
import { sanitizeSvg, SvgError } from '../lib/svg'

/**
 * Logos Rachel can choose from in Site settings → Brand.
 *
 * Starts with the catalog from brand/ (added by `npm run import:site`). She can add her own:
 * paste SVG code from Illustrator, Figma or Inkscape, or (later) ask Claude for a variation.
 *
 * Colouring: lines in `currentColor` follow the text colour (dark on white, light on the
 * charcoal band); anything styled `var(--logo-accent, …)` takes the chosen accent colour.
 */
export const Logos: CollectionConfig = {
  slug: 'logos',
  labels: { singular: 'Logo', plural: 'Logos' },
  admin: {
    group: 'Settings',
    useAsTitle: 'name',
    defaultColumns: ['name', 'family', 'source', 'updatedAt'],
    description: 'Logos to choose from in Site settings → Brand. Add your own by pasting SVG code.',
  },
  defaultSort: 'order',
  access: {
    read: anyone,
    create: editorsOnly,
    update: editorsOnly,
    delete: editorsOnly,
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'preview',
      type: 'ui',
      admin: { components: { Field: '/components/LogoPreview#LogoPreview' } },
    },
    {
      name: 'svg',
      label: 'SVG code',
      // A plain text box, not Payload's code editor: that editor downloads its code from a
      // public CDN at runtime, and a private admin shouldn't depend on (or call out to) one.
      type: 'textarea',
      required: true,
      admin: {
        rows: 8,
        description:
          'Paste the logo’s SVG code. It is cleaned when saved: scripts, links and anything that isn’t drawing are removed. ' +
          'Use currentColor for lines that should follow the text colour, and var(--logo-accent) for the accent.',
      },
      hooks: {
        beforeValidate: [
          ({ value }) => {
            if (typeof value !== 'string' || !value.trim()) return value
            try {
              return sanitizeSvg(value)
            } catch (err) {
              // Leave it as typed so `validate` can show the reason next to the field.
              if (err instanceof SvgError) return value
              throw err
            }
          },
        ],
      },
      validate: (value: unknown) => {
        if (typeof value !== 'string' || !value.trim()) return 'Paste the logo’s SVG code.'
        try {
          sanitizeSvg(value)
          return true
        } catch (err) {
          return err instanceof SvgError ? err.message : 'That SVG couldn’t be read.'
        }
      },
    },
    { name: 'description', type: 'textarea' },
    slugField(
      'name',
      'An id for the logo, filled in from the name. Used by the site and the import script.',
    ),
    {
      name: 'family',
      type: 'select',
      options: ['Title block', 'Ligature', 'Monogram'],
      admin: { position: 'sidebar' },
    },
    {
      name: 'source',
      type: 'select',
      required: true,
      defaultValue: 'custom',
      options: [
        { label: 'Catalog (brand/)', value: 'catalog' },
        { label: 'Added in the CMS', value: 'custom' },
        { label: 'Made with Claude', value: 'claude' },
      ],
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'basedOn',
      label: 'Based on',
      type: 'relationship',
      relationTo: 'logos',
      admin: { position: 'sidebar', description: 'The logo this one is a variation of, if any.' },
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 1000,
      admin: { position: 'sidebar', description: 'Lower numbers are listed first.' },
    },
  ],
}
