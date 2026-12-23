import type { GlobalConfig } from 'payload'

import { anyone, editorsOnly } from '../lib/access'

const HEX = /^#[0-9a-fA-F]{6}$/

/** Name, contact details and site-wide look. Edited in one place, used on every page. */
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Site settings',
  admin: { group: 'Settings' },
  versions: { max: 20 },
  access: { read: anyone, update: editorsOnly },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Identity',
          fields: [
            { name: 'name', type: 'text', required: true },
            { name: 'role', type: 'text', required: true, admin: { description: 'e.g. Architectural Designer' } },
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
                !value || /^https:\/\/(www\.)?linkedin\.com\//.test(String(value)) || 'Must be a linkedin.com link',
            },
            {
              name: 'resumePdf',
              label: 'Résumé PDF',
              type: 'upload',
              relationTo: 'media',
              admin: { description: 'Optional download on the Résumé page. Export it without your phone number.' },
            },
          ],
        },
        {
          label: 'Look',
          fields: [
            {
              name: 'accentColor',
              type: 'text',
              defaultValue: '#c46a3a',
              validate: (value: unknown) => !value || HEX.test(String(value)) || 'Use a hex color like #c46a3a',
              admin: { description: 'Highlight color for links and details, as a hex code (e.g. #c46a3a).' },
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
