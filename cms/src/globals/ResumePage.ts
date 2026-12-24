import type { GlobalConfig } from 'payload'

import { anyone, editorsOnly } from '../lib/access'

export const ResumePage: GlobalConfig = {
  slug: 'resume-page',
  label: 'Résumé page',
  admin: { group: 'Pages' },
  // Edits save as drafts; the site only uses what was last published.
  versions: { max: 20, drafts: true },
  access: { read: anyone, update: editorsOnly },
  fields: [
    {
      name: 'sections',
      type: 'array',
      labels: { singular: 'Section', plural: 'Sections' },
      admin: { description: 'e.g. Education, Work Experience, Honors.' },
      fields: [
        { name: 'heading', type: 'text', required: true },
        {
          name: 'entries',
          type: 'array',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'title', type: 'text', required: true },
                { name: 'role', type: 'text' },
                { name: 'dates', type: 'text', required: true },
              ],
            },
            { name: 'detail', type: 'textarea', admin: { description: 'One line per item.' } },
          ],
        },
      ],
    },
    {
      name: 'skills',
      type: 'array',
      fields: [
        { name: 'label', type: 'text', required: true },
        { name: 'items', type: 'text', hasMany: true },
      ],
    },
  ],
}
